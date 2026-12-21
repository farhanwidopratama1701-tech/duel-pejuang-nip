from pathlib import Path
import fitz
from PIL import Image, ImageDraw

pdf = Path(r"D:\gamecpns\Lynk Soal TIU SKD CPNS (1800++) - sahatu.id\Taksiran - Paket 1 (Bulat dan Pecahan) (50 Soal).pdf")
doc = fitz.open(pdf)
pages = list(range(12, 27)) + list(range(27, 71))
thumbs = []
for index in pages:
    page = doc[index]
    pix = page.get_pixmap(matrix=fitz.Matrix(0.48, 0.48), alpha=False)
    image = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
    canvas = Image.new("RGB", (image.width, image.height + 28), "white")
    canvas.paste(image, (0, 28))
    ImageDraw.Draw(canvas).text((8, 7), f"PDF page {index + 1}", fill="black")
    thumbs.append(canvas)
cols = 5
cell_w = max(image.width for image in thumbs)
cell_h = max(image.height for image in thumbs)
sheet = Image.new("RGB", (cols * cell_w, ((len(thumbs) + cols - 1) // cols) * cell_h), "#dce3ef")
for i, image in enumerate(thumbs):
    sheet.paste(image, ((i % cols) * cell_w, (i // cols) * cell_h))
out = Path(".zc-verify/taksiran-paket1-contact.png")
out.parent.mkdir(parents=True, exist_ok=True)
sheet.save(out)
print(out.resolve())
