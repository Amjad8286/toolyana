"""Makes the PDFs and pictures in this folder, with libraries the site doesn't use, so the tests
don't check pdf-lib against itself. Only needed to change a fixture:

    pip install pikepdf reportlab pillow
    python make.py <this folder> [linked form ...]   (all of them without names)
"""

import io
import os
import sys

import pikepdf
from pikepdf import Array, Dictionary, Name, String
from PIL import Image, ImageChops, ImageCms
from reportlab.lib.colors import black, white
from reportlab.lib.pagesizes import A4, letter
from reportlab.pdfgen import canvas

OUT = sys.argv[1]
path = lambda name: os.path.join(OUT, name)


def save(pdf, name, **kw):
    if "encryption" not in kw:
        kw["deterministic_id"] = True
    pdf.save(path(name), **kw)


def text_pages(name, label, pages, size=A4, outline=False):
    """Pages that say "<label> 1", "<label> 2"…"""
    c = canvas.Canvas(path(name), pagesize=size, invariant=1)
    for i in range(1, pages + 1):
        c.setFont("Helvetica", 36)
        c.drawString(72, size[1] - 120, f"{label} {i}")
        if outline:
            c.bookmarkPage(f"p{i}")
            c.addOutlineEntry(f"{label} {i}", f"p{i}", 0)
        c.showPage()
    c.save()


def page(pdf, content, size=(300, 200), **resources):
    p = pdf.add_blank_page(page_size=size)
    p.Contents = pdf.make_stream(content.encode())
    p.Resources = Dictionary(**resources)
    return p


def helvetica(pdf):
    return pdf.make_indirect(
        Dictionary(Type=Name.Font, Subtype=Name.Type1, BaseFont=Name.Helvetica, Encoding=Name.WinAnsiEncoding)
    )


def form_xobject(pdf, content, box=(0, 0, 100, 20), **entries):
    s = pdf.make_stream(content.encode())
    s.Type = Name.XObject
    s.Subtype = Name.Form
    s.BBox = Array(box)
    for key, value in entries.items():
        s[f"/{key}"] = value
    return s


def linked():
    """Page 1 lists the others: a link to each, by an explicit or a named destination, and a web link."""
    with pikepdf.new() as pdf:
        font = helvetica(pdf)
        for i in range(1, 7):
            page(pdf, f"BT /F1 18 Tf 20 150 Td (Chapter {i}) Tj ET", Font=Dictionary(F1=font))
        names = []
        links = []
        for i in range(2, 7):
            target = pdf.pages[i - 1].obj
            box = Array([20, 20 * i, 120, 20 * i + 15])
            link = Dictionary(Type=Name.Annot, Subtype=Name.Link, Rect=box, Border=Array([0, 0, 0]))
            if i % 3 == 0:
                link.Dest = Array([target, Name.XYZ, 0, 200, 0])
            elif i % 3 == 1:
                link.A = Dictionary(S=Name.GoTo, D=Array([target, Name.Fit]))
            else:
                names += [String(f"chapter{i}"), Dictionary(D=Array([target, Name.FitH, 180]))]
                link.A = Dictionary(S=Name.GoTo, D=String(f"chapter{i}"))
            links.append(pdf.make_indirect(link))
        links.append(
            pdf.make_indirect(
                Dictionary(
                    Type=Name.Annot,
                    Subtype=Name.Link,
                    Rect=Array([20, 2, 120, 16]),
                    Border=Array([0, 0, 0]),
                    A=Dictionary(S=Name.URI, URI=String("https://example.com/")),
                )
            )
        )
        first = pdf.pages[0].obj
        for link in links:
            link.P = first
        first.Annots = pdf.make_indirect(Array(links))
        pdf.Root.Names = Dictionary(Dests=Dictionary(Kids=Array([pdf.make_indirect(Dictionary(Names=Array(names), Limits=Array([names[0], names[-2]])))])))
        # An article thread through every page.
        beads = [pdf.make_indirect(Dictionary(Type=Name.Bead, R=Array([0, 0, 300, 200]))) for _ in pdf.pages]
        for i, bead in enumerate(beads):
            bead.N = beads[(i + 1) % len(beads)]
            bead.V = beads[i - 1]
            bead.P = pdf.pages[i].obj
            pdf.pages[i].obj.B = Array([bead])
        save(pdf, "linked.pdf")


def shared_pictures():
    """Three pages that share one resource list, as FPDF and TCPDF write them: every page names every picture."""
    with pikepdf.new() as pdf:
        pictures = {}
        for i, colour in enumerate([(200, 30, 30), (30, 160, 60), (30, 60, 200)], 1):
            data = io.BytesIO()
            Image.new("RGB", (16, 16), colour).save(data, "JPEG", quality=90)
            s = pdf.make_stream(data.getvalue())
            s.Type, s.Subtype = Name.XObject, Name.Image
            s.Width = s.Height = 16
            s.ColorSpace, s.BitsPerComponent, s.Filter = Name.DeviceRGB, 8, Name.DCTDecode
            pictures[f"/I{i}"] = s
        shared = pdf.make_indirect(
            Dictionary(Font=Dictionary(F1=helvetica(pdf)), XObject=Dictionary(pictures))
        )
        for i in range(1, 4):
            p = page(pdf, f"q 100 0 0 100 20 20 cm /I{i} Do Q BT /F1 18 Tf 20 150 Td (Picture {i}) Tj ET")
            p.Resources = shared
        save(pdf, "shared-pictures.pdf")


def bare_form():
    """Page 1 draws a form with no resource list of its own, so its picture is named only inside the form."""
    with pikepdf.new() as pdf:
        inner = form_xobject(pdf, "BT /F2 12 Tf 0 5 Td (Inside) Tj ET")
        fonts = Dictionary(F1=helvetica(pdf), F2=helvetica(pdf), F3=helvetica(pdf))
        shared = pdf.make_indirect(Dictionary(Font=fonts, XObject=Dictionary(Fm1=inner)))
        for i in range(1, 3):
            p = page(pdf, f"BT /F1 18 Tf 20 150 Td (Bare {i}) Tj ET /Fm1 Do")
            p.Resources = shared
        save(pdf, "bare-form.pdf")


def turned():
    """Size, crop and turn that pages inherit from the page tree; page 2 has its own."""
    with pikepdf.new() as pdf:
        font = helvetica(pdf)
        for i in range(1, 3):
            page(pdf, f"BT /F1 18 Tf 40 100 Td (Turned {i}) Tj ET", Font=Dictionary(F1=font))
        tree = pdf.Root.Pages
        tree.MediaBox = Array([0, 0, 400, 300])
        tree.CropBox = Array([20, 10, 380, 290])
        tree.Rotate = 90
        tree.Resources = Dictionary(Font=Dictionary(F1=font))
        del pdf.pages[0].obj["/MediaBox"], pdf.pages[0].obj["/Resources"]
        pdf.pages[1].obj.Rotate = 0
        pdf.pages[1].obj.MediaBox = Array([0, 0, 200, 500])
        pdf.pages[1].obj.CropBox = Array([0, 0, 200, 500])
        save(pdf, "turned.pdf")


def form():
    """A filled form on two pages: text, a tick box and a radio group whose buttons are on both pages."""
    c = canvas.Canvas(path("form.pdf"), pagesize=(300, 200), invariant=1)
    f = c.acroForm
    c.drawString(20, 170, "Form page 1")
    f.textfield(name="name", x=20, y=120, width=200, height=20, value="Asha Rao", borderStyle="solid", fillColor=white, textColor=black, forceBorder=True)
    f.checkbox(name="agree", x=20, y=90, size=16, checked=True, borderStyle="solid")
    f.radio(name="plan", value="basic", selected=False, x=20, y=60, size=16)
    c.showPage()
    c.drawString(20, 170, "Form page 2")
    f.radio(name="plan", value="full", selected=True, x=20, y=60, size=16)
    f.textfield(name="city", x=20, y=120, width=200, height=20, value="Pune", forceBorder=True)
    c.showPage()
    c.save()


def signed():
    """A page with a signature (made up: it was never valid) that shows as a stamp, and an empty signature box."""
    with pikepdf.new() as pdf:
        font = helvetica(pdf)
        p = page(pdf, "BT /F1 18 Tf 20 150 Td (Signed page) Tj ET", Font=Dictionary(F1=font))
        stamp = form_xobject(pdf, "BT /F1 9 Tf 2 6 Td (Signed by A. Rao) Tj ET", Resources=Dictionary(Font=Dictionary(F1=font)))
        value = pdf.make_indirect(
            Dictionary(Type=Name.Sig, Filter=Name("/Adobe.PPKLite"), SubFilter=Name("/adbe.pkcs7.detached"), Name=String("A. Rao"), ByteRange=Array([0, 10, 20, 10]), Contents=String(b"\x30\x00" * 16))
        )
        done = pdf.make_indirect(
            Dictionary(Type=Name.Annot, Subtype=Name.Widget, FT=Name.Sig, T=String("signature"), Rect=Array([20, 20, 120, 40]), F=132, V=value, AP=Dictionary(N=stamp), P=p.obj)
        )
        empty = pdf.make_indirect(
            Dictionary(Type=Name.Annot, Subtype=Name.Widget, FT=Name.Sig, T=String("witness"), Rect=Array([150, 20, 250, 40]), F=4, P=p.obj)
        )
        p.obj.Annots = Array([done, empty])
        pdf.Root.AcroForm = pdf.make_indirect(Dictionary(Fields=Array([done, empty]), SigFlags=3))
        save(pdf, "signed.pdf")


def layers():
    """Two layers, "Drawing" on and "Draft" off."""
    with pikepdf.new() as pdf:
        on = pdf.make_indirect(Dictionary(Type=Name.OCG, Name=String("Drawing")))
        off = pdf.make_indirect(Dictionary(Type=Name.OCG, Name=String("Draft")))
        page(
            pdf,
            "/OC /L1 BDC BT /F1 18 Tf 20 150 Td (Drawing) Tj ET EMC /OC /L2 BDC BT /F1 18 Tf 20 100 Td (Draft) Tj ET EMC",
            Font=Dictionary(F1=helvetica(pdf)),
            Properties=Dictionary(L1=on, L2=off),
        )
        pdf.Root.OCProperties = Dictionary(OCGs=Array([on, off]), D=Dictionary(Order=Array([on, off]), OFF=Array([off])))
        save(pdf, "layers.pdf")


def please_wait():
    """An XFA form: what it shows is in the XFA part, and its only page asks for Adobe Reader."""
    with pikepdf.new() as pdf:
        page(pdf, "BT /F1 12 Tf 20 150 Td (Please wait...) Tj ET", Font=Dictionary(F1=helvetica(pdf)))
        pdf.Root.AcroForm = Dictionary(Fields=Array([]), XFA=pdf.make_stream(b"<xdp:xdp xmlns:xdp='http://ns.adobe.com/xdp/'/>"))
        pdf.Root.NeedsRendering = True
        save(pdf, "please-wait.pdf")


def attached():
    """A page with a file attached to the document."""
    text_pages("attached.pdf", "Cover", 1)
    with pikepdf.open(path("attached.pdf"), allow_overwriting_input=True) as pdf:
        pdf.attachments["data.xml"] = pikepdf.AttachedFileSpec(pdf, b"<data/>", filename="data.xml")
        save(pdf, "attached.pdf")


def locked():
    """The same three pages behind each kind of password. "open" opens them, and so does the owner's "boss"."""
    limits = pikepdf.Permissions(modify_assembly=False, modify_other=False, extract=False)
    kinds = {
        "locked-rc4.pdf": dict(user="open", owner="boss", R=3, aes=False, metadata=False),
        "locked-aes128.pdf": dict(user="open", owner="boss", R=4, aes=True),
        "locked-aes256.pdf": dict(user="open", owner="boss", R=6),
        "locked-hindi.pdf": dict(user="पासवर्ड", owner="boss", R=6),
        # No password to open, but the author limits changes, as bank statements often do.
        "limits-rc4.pdf": dict(user="", owner="boss", R=3, aes=False, metadata=False, allow=limits),
        "limits-aes256.pdf": dict(user="", owner="boss", R=6, allow=limits),
    }
    text_pages("three.pdf", "Sheet", 3, letter)
    for name, kind in kinds.items():
        with pikepdf.open(path("three.pdf")) as pdf:
            save(pdf, name, encryption=pikepdf.Encryption(**kind))


def quarters(mode, colours):
    """A picture with a colour of its own in each quarter: top left, top right, bottom left, bottom right."""
    image = Image.new(mode, (64, 32))
    for i, colour in enumerate(colours):
        image.paste(colour, (32 * (i % 2), 16 * (i // 2), 32 * (i % 2) + 32, 16 * (i // 2) + 16))
    return image


def without_marker(data, marker):
    """The JPG without its segments of one kind."""
    out, i = data[:2], 2
    while data[i + 1] != 0xDA:
        end = i + 2 + int.from_bytes(data[i + 2 : i + 4], "big")
        if data[i + 1] != marker:
            out += data[i:end]
        i = end
    return out + data[i:]


def pictures():
    """JPGs of every kind. PNGs are made in the tests, where their bytes can be written by hand."""
    def jpg(image, **kw):
        data = io.BytesIO()
        image.save(data, "JPEG", quality=95, subsampling=0, **kw)
        return data.getvalue()

    def write(name, data):
        with open(path(name), "wb") as f:
            f.write(data)

    rgb = quarters("RGB", [(220, 30, 30), (30, 160, 60), (30, 60, 200), (240, 210, 40)])
    exif = Image.Exif()
    exif[0x010F] = "SecretCam"
    exif.get_ifd(0x8825)[1] = "N"
    profile = ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB")).tobytes()
    video = b"\0\0\0\x18ftypmp42 a secret video" + bytes(range(256))
    write("photo.jpg", jpg(rgb, exif=exif, icc_profile=profile, comment=b"Secret note") + video)
    write("progressive.jpg", jpg(rgb, progressive=True))
    write("grey.jpg", jpg(quarters("L", [0, 90, 180, 255])))
    # Red, green and blue stored as they are; only the parts' names say so.
    write("plain-rgb.jpg", without_marker(jpg(rgb, keep_rgb=True), 0xEE))
    # Adobe's programs store ink the other way round, and say so with a marker of their own.
    ink = quarters("CMYK", [(255, 0, 0, 0), (0, 255, 0, 0), (0, 0, 255, 0), (0, 0, 0, 255)])
    write("cmyk-adobe.jpg", jpg(ink))
    write("cmyk.jpg", without_marker(jpg(ImageChops.invert(ink)), 0xEE))


def ten():
    text_pages("ten.pdf", "Page", 10, outline=True)


ALL = [ten, linked, shared_pictures, bare_form, turned, form, signed, layers, please_wait, attached, locked, pictures]
for make in ALL:
    if len(sys.argv) == 2 or make.__name__ in sys.argv[2:]:
        make()
