# -*- coding: utf-8 -*-
"""d8（这台机器上的 R8 8.2.2-dev，build-tools 34）遇到「非静态内部类 / 实例上下文里的
匿名类」会 NPE：它们的合成构造参数（this$0、val$xxx）在 MethodParameters 属性里
name_index = 0，R8 对空名字调 length() 崩掉。

这里把所有 .class 的 MethodParameters 属性（纯调试/反射元数据）删掉，再交给 d8。

用法: python strip_enclosing.py <classes 目录>
"""
import os
import struct
import sys


def u2(b, p):
    return struct.unpack_from(">H", b, p)[0]


def u4(b, p):
    return struct.unpack_from(">I", b, p)[0]


def utf8_of(b, cp_utf8, idx):
    return cp_utf8.get(idx, b"")


def filter_attrs(b, p, cp_utf8, drop):
    """返回 (新字节, 删掉的个数)。p 指向 attribute_count。"""
    n = u2(b, p)
    q = p + 2
    kept = []
    for _ in range(n):
        ni = u2(b, q)
        ln = u4(b, q + 2)
        if utf8_of(b, cp_utf8, ni) not in drop:
            kept.append(b[q:q + 6 + ln])
        q += 6 + ln
    return struct.pack(">H", len(kept)) + b"".join(kept), n - len(kept)


def process(path, drop):
    b = open(path, "rb").read()
    if b[:4] != b"\xca\xfe\xba\xbe":
        return 0
    p = 8
    cp_count = u2(b, p)
    p += 2
    cp_utf8 = {}
    i = 1
    while i < cp_count:
        tag = b[p]
        p += 1
        if tag == 1:
            ln = u2(b, p)
            cp_utf8[i] = b[p + 2:p + 2 + ln]
            p += 2 + ln
        elif tag in (3, 4):
            p += 4
        elif tag in (5, 6):
            p += 8
            i += 1
        elif tag in (7, 8, 16, 19, 20):
            p += 2
        elif tag in (9, 10, 11, 12, 17, 18):
            p += 4
        elif tag == 15:
            p += 3
        else:
            raise ValueError("bad cp tag %d in %s" % (tag, path))
        i += 1
    out = [b[:p + 6]]
    p += 6                      # access_flags, this_class, super_class
    ic = u2(b, p)
    out.append(b[p:p + 2 + 2 * ic])
    p += 2 + 2 * ic

    removed = 0
    # fields
    fc = u2(b, p)
    out.append(b[p:p + 2])
    p += 2
    for _ in range(fc):
        out.append(b[p:p + 6])
        p += 6
        n = u2(b, p)
        q = p + 2
        for _ in range(n):
            q += 6 + u4(b, q + 2)
        out.append(b[p:q])
        p = q
    # methods
    mc = u2(b, p)
    out.append(b[p:p + 2])
    p += 2
    for _ in range(mc):
        out.append(b[p:p + 6])
        p += 6
        new, k = filter_attrs(b, p, cp_utf8, drop)
        removed += k
        out.append(new)
        # 跳过原属性区
        n = u2(b, p)
        q = p + 2
        for _ in range(n):
            q += 6 + u4(b, q + 2)
        p = q
    # class attributes
    new, k = filter_attrs(b, p, cp_utf8, drop)
    removed += k
    out.append(new)
    if removed == 0:
        return 0
    open(path, "wb").write(b"".join(out))
    return removed


def main():
    root = sys.argv[1]
    drop = {b"MethodParameters"}
    n = tot = removed = 0
    for d, _, fs in os.walk(root):
        for f in fs:
            if f.endswith(".class"):
                tot += 1
                k = process(os.path.join(d, f), drop)
                if k:
                    n += 1
                    removed += k
    print("stripped %d attrs from %d / %d classes" % (removed, n, tot))
    return 0


sys.exit(main())
