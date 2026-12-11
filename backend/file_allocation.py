"""Filesystem-reported allocation for a checked private file, without data reads."""
import ctypes
import os
import stat


# Reparse/offline/recall metadata cannot establish a fully local regular file.
UNAVAILABLE_ATTRIBUTES = 0x400 | 0x1000 | 0x40000 | 0x400000


class _AttributeTag(ctypes.Structure):
    _fields_ = [("attributes", ctypes.c_uint32), ("tag", ctypes.c_uint32)]


class _StandardInfo(ctypes.Structure):
    _fields_ = [("allocation", ctypes.c_int64), ("logical", ctypes.c_int64),
                ("links", ctypes.c_uint32), ("delete_pending", ctypes.c_ubyte),
                ("directory", ctypes.c_ubyte)]


def allocated_file_bytes(path, info):
    """Caller guards ancestors; this optional sample never estimates allocation."""
    if (not stat.S_ISREG(info.st_mode)
            or getattr(info, "st_file_attributes", 0) & UNAVAILABLE_ATTRIBUTES):
        return None
    if os.name != "nt":
        blocks = getattr(info, "st_blocks", None)
        return blocks * 512 if type(blocks) is int and blocks >= 0 and info.st_nlink == 1 else None
    try:
        api = ctypes.WinDLL("kernel32", use_last_error=True)
        api.CreateFileW.argtypes = [ctypes.c_wchar_p, ctypes.c_uint32, ctypes.c_uint32,
                                   ctypes.c_void_p, ctypes.c_uint32, ctypes.c_uint32, ctypes.c_void_p]
        api.CreateFileW.restype = ctypes.c_void_p
        api.GetFileInformationByHandleEx.argtypes = [ctypes.c_void_p, ctypes.c_int,
                                                    ctypes.c_void_p, ctypes.c_uint32]
        api.GetFileInformationByHandleEx.restype = ctypes.c_int
        api.CloseHandle.argtypes = [ctypes.c_void_p]
        api.CloseHandle.restype = ctypes.c_int
        # Access 0 grants no data-read permission. Open the final reparse point
        # itself, without recall, and never create or truncate a file.
        handle = api.CreateFileW(str(path), 0, 7, None, 3, 0x00200000 | 0x00100000, None)
        if handle in (None, 0, ctypes.c_void_p(-1).value):
            return None
        allocation = None
        try:
            tag, size = _AttributeTag(), _StandardInfo()
            unsafe = UNAVAILABLE_ATTRIBUTES | 0x10 | 0x40  # Directory/device handles too.
            if (api.GetFileInformationByHandleEx(handle, 9, ctypes.byref(tag), ctypes.sizeof(tag))
                    and not (tag.attributes & unsafe or tag.tag)
                    and api.GetFileInformationByHandleEx(handle, 1, ctypes.byref(size), ctypes.sizeof(size))
                    and not (size.directory or size.delete_pending)
                    and size.links == 1 and size.allocation >= 0 and size.logical == info.st_size
                    and api.GetFileInformationByHandleEx(handle, 9, ctypes.byref(tag), ctypes.sizeof(tag))
                    and not (tag.attributes & unsafe or tag.tag)):
                allocation = size.allocation
        finally:
            if not api.CloseHandle(handle):
                allocation = None
        return allocation
    except (OSError, ValueError, AttributeError, OverflowError):
        return None
