"""BORRAR PLACA / LOGO DE LOJA / TEXTO numa foto baixada (01/12/2026; antes ficava em Episodios/1/.trabalho_claude).
Olhar a foto com grade (fotos.py ver) e dar a caixa em % da foto. Guarda a original em imagens/.originais/ (fora do vídeo e do selo).

Uso (Python do editor, tem o Pillow):
  "4) Não mexer/.venv/bin/python" borrar.py <ep> <id> <arquivo em imagens/> x0 y0 x1 y1 [x0 y0 x1 y1 ...]
"""
import shutil
import sys
from pathlib import Path

from PIL import Image, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parent))
from episodios import Episodio  # noqa: E402


def main():
    if len(sys.argv) < 8 or (len(sys.argv) - 4) % 4:
        print(__doc__)
        return 2
    ep = Episodio(sys.argv[1])
    corte = ep.corte(int(sys.argv[2]))
    if corte.get("ok_revisao") or corte.get("entregue"):
        print("corte APROVADO por ele: não se mexe")
        return 1
    foto = ep.pasta_corte(corte) / "imagens" / sys.argv[3]
    guardada = foto.parent / ".originais" / foto.name
    guardada.parent.mkdir(exist_ok=True)
    if not guardada.exists():
        shutil.copy2(foto, guardada)
    im = Image.open(foto)
    nums = [float(v) for v in sys.argv[4:]]
    for k in range(0, len(nums), 4):
        x0, y0, x1, y1 = (int(nums[k + j] / 100 * (im.width if j % 2 == 0 else im.height)) for j in range(4))
        caixa = im.crop((x0, y0, x1, y1))
        raio = max(6, (x1 - x0) // 8)
        im.paste(caixa.filter(ImageFilter.GaussianBlur(raio)), (x0, y0))
    im.save(foto)
    print(f"borrado: {foto.name} ({len(nums) // 4} área(s)); original em imagens/.originais/")
    return 0


if __name__ == "__main__":
    sys.exit(main())
