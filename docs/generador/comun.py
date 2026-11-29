"""Estilos compartidos de los documentos PDF (Times New Roman 14 negrita / 12 justificado)."""
from pathlib import Path

from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

FUENTES = Path("C:/Windows/Fonts")
RAIZ = Path(__file__).resolve().parents[2]
DOCS = RAIZ / "docs"
CAPTURAS = DOCS / "capturas"


def registrar_fuentes() -> None:
    pdfmetrics.registerFont(TTFont("TNR", str(FUENTES / "times.ttf")))
    pdfmetrics.registerFont(TTFont("TNR-Bold", str(FUENTES / "timesbd.ttf")))
    pdfmetrics.registerFont(TTFont("TNR-Italic", str(FUENTES / "timesi.ttf")))
    pdfmetrics.registerFont(TTFont("TNR-BoldItalic", str(FUENTES / "timesbi.ttf")))
    pdfmetrics.registerFontFamily("TNR", normal="TNR", bold="TNR-Bold", italic="TNR-Italic", boldItalic="TNR-BoldItalic")
    # Solo para los casilleros de verificación (☐ ☑), que Times New Roman no incluye
    pdfmetrics.registerFont(TTFont("Simbolos", str(FUENTES / "seguisym.ttf")))


def estilos(titulos_centrados: bool = False) -> dict[str, ParagraphStyle]:
    alineacion_titulo = TA_CENTER if titulos_centrados else TA_LEFT
    return {
        "titulo": ParagraphStyle("titulo", fontName="TNR-Bold", fontSize=14, leading=18, spaceBefore=14, spaceAfter=8, alignment=alineacion_titulo, keepWithNext=1),
        "subtitulo": ParagraphStyle("subtitulo", fontName="TNR-Bold", fontSize=14, leading=18, spaceBefore=10, spaceAfter=6, alignment=alineacion_titulo, keepWithNext=1),
        "texto": ParagraphStyle("texto", fontName="TNR", fontSize=12, leading=15.5, spaceAfter=6, alignment=TA_JUSTIFY),
        "vineta": ParagraphStyle("vineta", fontName="TNR", fontSize=12, leading=15.5, spaceAfter=3, alignment=TA_JUSTIFY, leftIndent=18, bulletIndent=6),
        "leyenda": ParagraphStyle("leyenda", fontName="TNR-Italic", fontSize=12, leading=15, spaceBefore=3, spaceAfter=10, alignment=TA_JUSTIFY),
        "celda": ParagraphStyle("celda", fontName="TNR", fontSize=12, leading=14.5, alignment=TA_JUSTIFY),
        "celda_izq": ParagraphStyle("celda_izq", fontName="TNR", fontSize=12, leading=14.5, alignment=TA_LEFT),
        "celda_negrita": ParagraphStyle("celda_negrita", fontName="TNR-Bold", fontSize=12, leading=14.5, alignment=TA_LEFT),
        "portada": ParagraphStyle("portada", fontName="TNR", fontSize=12, leading=16, alignment=TA_CENTER, spaceAfter=4),
        "portada_titulo": ParagraphStyle("portada_titulo", fontName="TNR-Bold", fontSize=14, leading=20, alignment=TA_CENTER, spaceAfter=10),
        "indice1": ParagraphStyle("indice1", fontName="TNR", fontSize=12, leading=16, leftIndent=0),
        "indice2": ParagraphStyle("indice2", fontName="TNR", fontSize=12, leading=15, leftIndent=18),
    }
