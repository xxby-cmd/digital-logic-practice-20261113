"""Parse submitted learning files as data only; no Office/TeX execution or network."""
import json, sys, zipfile, pathlib, posixpath, io, warnings
from xml.etree import ElementTree as ET

MAX_IMAGES = 12
MAX_TEXT = 60000
MAX_ZIP = 64 * 1024 * 1024
MAX_PIXELS = 45_000_000
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
M = "{http://schemas.openxmlformats.org/officeDocument/2006/math}"
A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
PKG = "{http://schemas.openxmlformats.org/package/2006/relationships}"

class AnswerReadError(Exception): pass

def tag(node): return node.tag.split("}")[-1]

class Reader:
    def __init__(self):
        self.images = []
        self.text_chars = 0

    def add_image(self, raw, label):
        from PIL import Image, ImageOps
        Image.MAX_IMAGE_PIXELS = MAX_PIXELS
        if len(self.images) >= MAX_IMAGES:
            raise AnswerReadError("附件合计最多支持 12 张图片或 PDF 页面，请拆分作答。")
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            try:
                with Image.open(io.BytesIO(raw)) as image:
                    if image.width * image.height > MAX_PIXELS or image.width < 1 or image.height < 1:
                        raise AnswerReadError("图片像素过大，请先适当缩小图片。")
                    if getattr(image, "n_frames", 1) != 1:
                        raise AnswerReadError("多帧或多页图片请转为单张图片或 PDF。")
                    image.load()
                    image = ImageOps.exif_transpose(image)
                    image.thumbnail((2100, 2400), Image.Resampling.LANCZOS)
                    if image.mode in ("RGBA", "LA") or "transparency" in image.info:
                        bg = Image.new("RGB", image.size, "white")
                        rgba = image.convert("RGBA")
                        bg.paste(rgba, mask=rgba.getchannel("A"))
                        image = bg
                    else:
                        image = image.convert("RGB")
                    name = "answer-image-%02d.png" % (len(self.images)+1)
                    image.save(name, format="PNG", optimize=False)
            except AnswerReadError: raise
            except Exception: raise AnswerReadError("图片无法读取，请重新保存为清晰的 PNG 或 JPG。")
        self.images.append(name)
        return "[随附图片 %d：%s]" % (len(self.images), label)

    def pdf(self, raw, name):
        import pymupdf
        try:
            with pymupdf.open(stream=raw, filetype="pdf") as doc:
                if doc.needs_pass: raise AnswerReadError("PDF 已加密，请上传可直接打开的版本。")
                if not doc.page_count or doc.page_count > MAX_IMAGES-len(self.images):
                    raise AnswerReadError("附件合计最多支持 12 张图片或 PDF 页面，请按题拆分 PDF。")
                output = []
                for n, page in enumerate(doc):
                    rect = page.rect
                    if rect.width <= 0 or rect.height <= 0: raise AnswerReadError("PDF 有无法读取的页面。")
                    scale = min(3.5, 2300 / max(rect.width, rect.height))
                    # Native rendering preserves handwritten notes, drawing and formulas.
                    pix = page.get_pixmap(matrix=pymupdf.Matrix(scale,scale), alpha=False, annots=True)
                    marker = self.add_image(pix.tobytes("png"), "%s 第%d页"%(name,n+1))
                    output.append(marker)
                return "\n".join(output)
        except AnswerReadError: raise
        except Exception: raise AnswerReadError("PDF 无法读取，请打开后重新导出或上传页面图片。")

    def docx(self, raw, name):
        from defusedxml.ElementTree import fromstring
        try:
            with zipfile.ZipFile(io.BytesIO(raw)) as z:
                entries = z.infolist()
                if len(entries)>2000 or sum(f.file_size for f in entries)>MAX_ZIP:
                    raise AnswerReadError("Word 文件内部内容过大，请缩小文档或导出 PDF。")
                names = [f.filename for f in entries]
                if len(set(names))!=len(names) or any(f.flag_bits & 1 for f in entries):
                    raise AnswerReadError("Word 文件结构异常或已加密，请重新另存。")
                doc = fromstring(z.read("word/document.xml"))
                relationships = {}
                if "word/_rels/document.xml.rels" in names:
                    rels = fromstring(z.read("word/_rels/document.xml.rels"))
                    for rel in rels:
                        target = rel.get("Target","")
                        if rel.get("TargetMode","").lower()=="external": continue
                        if target.startswith("/"): target=target[1:]
                        else: target=posixpath.normpath(posixpath.join("word",target))
                        if target.startswith("word/media/") and target in names:
                            relationships[rel.get("Id")]=target
                def eq(node):
                    t=tag(node)
                    def child(k):
                        v=node.find(M+k)
                        return eq(v) if v is not None else ""
                    if t.endswith("Pr"): return ""
                    if t=="t": return node.text or ""
                    if t=="f": return "\\frac{"+child("num")+"}{"+child("den")+"}"
                    if t=="sSup": return "{"+child("e")+"}^{"+child("sup")+"}"
                    if t=="sSub": return "{"+child("e")+"}_{"+child("sub")+"}"
                    if t=="sSubSup": return "{"+child("e")+"}_{"+child("sub")+"}^{"+child("sup")+"}"
                    if t=="rad":
                        degree=child("deg")
                        return "\\sqrt"+("["+degree+"]" if degree else "")+"{"+child("e")+"}"
                    if t=="m": return "\\begin{matrix}"+" \\\\ ".join(" & ".join(eq(c) for c in r if tag(c)=="e") for r in node if tag(r)=="mr")+"\\end{matrix}"
                    if t=="eqArr": return " ; ".join(eq(n) for n in node if tag(n)=="e")
                    if t in ("nary","limLow","limUpp","acc","bar","func","groupChr"):
                        # Preserve the structure rather than silently losing the operator/accents.
                        head=next((n.get(M+"val") for n in node.iter() if tag(n)=="chr" and n.get(M+"val")),t)
                        return head+"("+", ".join(tag(c)+"="+eq(c) for c in node if not tag(c).endswith("Pr"))+")"
                    return "".join(eq(c) for c in node)
                def paragraph(node):
                    out=[]
                    def visit(n):
                        if n.tag in (M+"oMath",M+"oMathPara"):out.append(" $"+eq(n)+"$ ");return
                        if n.tag==W+"t" or n.tag==W+"instrText":
                            if n.tag==W+"t":out.append(n.text or "")
                            return
                        if n.tag==W+"tab":out.append("\t");return
                        if n.tag in (W+"br",W+"cr"):out.append("\n");return
                        if n.tag in (W+"object",W+"pict",W+"altChunk") or tag(n) in ("chart","relIds","wsp","spTree"):
                            raise AnswerReadError("Word 含无法可靠读取的嵌入对象或复杂绘图，请另存为 PDF。")
                        if n.tag==A+"blip":
                            rid=n.get(R+"embed")
                            if not rid or rid not in relationships:raise AnswerReadError("Word 含无法读取的外部链接图像，请导出 PDF。")
                            target=relationships[rid]
                            out.append(self.add_image(z.read(target),name+" 内嵌图"))
                            return
                        if n.tag in (W+"drawing",) and not any(x.tag==A+"blip" for x in n.iter()):
                            raise AnswerReadError("Word 含无法可靠读取的绘图，请另存为 PDF。")
                        for c in n:visit(c)
                    visit(node)
                    return "".join(out)
                def block(node):
                    if node.tag==W+"p":return paragraph(node)
                    if node.tag==W+"tbl":
                        return "\n".join(" | ".join(" / ".join(block(c) for c in cell if c.tag in (W+"p",W+"tbl")) for cell in row if cell.tag==W+"tc") for row in node if row.tag==W+"tr")
                    return "\n".join(block(c) for c in node)
                body=doc.find(W+"body")
                if body is None: raise AnswerReadError("Word 文档缺少正文。")
                result=block(body).strip()
                if not result:raise AnswerReadError("Word 正文没有可读取的内容。")
                return result
        except AnswerReadError:raise
        except Exception:raise AnswerReadError("Word 文档无法解析，请另存为 DOCX 或 PDF。")

    def text(self, raw, name):
        try:
            value=raw.decode("utf-8-sig")
        except UnicodeError:
            try:value=raw.decode("gb18030")
            except UnicodeError:raise AnswerReadError("文本编码无法识别，请将文件另存为 UTF-8。")
        if not value.strip():raise AnswerReadError("文本文件为空。")
        return value

    def parse(self,item):
        name=item["name"]
        raw=pathlib.Path(item["file"]).read_bytes()
        ext=name.rsplit(".",1)[-1].lower()
        if ext in ("png","jpg","jpeg","webp","bmp","tif","tiff"):value=self.add_image(raw,name)
        elif ext=="pdf":value=self.pdf(raw,name)
        elif ext=="docx":value=self.docx(raw,name)
        elif ext in ("tex","txt","md","csv"):value=self.text(raw,name)
        else:raise AnswerReadError("不支持的作答附件格式。")
        self.text_chars+=len(value)
        if self.text_chars>MAX_TEXT:raise AnswerReadError("附件文本过长，请精简或按题拆分作答。")
        return {"name":name,"content":value}

def main():
    try:
        manifest=json.loads(pathlib.Path("attachments.json").read_text(encoding="utf-8"))
        r=Reader()
        files=[r.parse(item) for item in manifest]
        result={"files":files,"images":r.images}
    except AnswerReadError as exc: result={"error":str(exc)}
    except (ImportError, ModuleNotFoundError): result={"error":"本机缺少附件解析库，请检查 Python 的 Pillow、PyMuPDF 和 defusedxml。"}
    except Exception: result={"error":"附件无法可靠读取，请重新导出或上传清晰图片。"}
    sys.stdout.reconfigure(encoding="utf-8")
    print(json.dumps(result,ensure_ascii=False))
if __name__=="__main__":main()
