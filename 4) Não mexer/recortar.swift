// Tira o fundo de uma foto usando o recorte do proprio macOS (o mesmo do app Fotos,
// "tirar o fundo"). Funciona com qualquer fundo, nao so branco.
// Uso: swift recortar.swift "<foto de entrada>" "<saida (sem fundo).png>"
import AppKit
import CoreImage
import Vision

let args = CommandLine.arguments
guard args.count == 3 else {
    print("uso: swift recortar.swift <entrada> <saida.png>")
    exit(1)
}
let url = URL(fileURLWithPath: args[1])
guard let ci = CIImage(contentsOf: url, options: [.applyOrientationProperty: true]) else {
    print("nao consegui abrir a imagem")
    exit(1)
}
let req = VNGenerateForegroundInstanceMaskRequest()
let handler = VNImageRequestHandler(ciImage: ci)
do {
    try handler.perform([req])
} catch {
    print("erro no recorte: \(error)")
    exit(1)
}
guard let obs = req.results?.first, !obs.allInstances.isEmpty else {
    print("nenhum objeto encontrado na foto")
    exit(2)
}
// junta todos os objetos encontrados e recorta no tamanho do conteudo
let buf = try obs.generateMaskedImage(ofInstances: obs.allInstances, from: handler,
                                      croppedToInstancesExtent: true)
let saida = CIImage(cvPixelBuffer: buf)
let ctx = CIContext()
guard let cs = CGColorSpace(name: CGColorSpace.sRGB) else { exit(1) }
try ctx.writePNGRepresentation(of: saida, to: URL(fileURLWithPath: args[2]), format: .RGBA8,
                               colorSpace: cs)
print("ok: \(args[2]) (\(Int(saida.extent.width))x\(Int(saida.extent.height)), \(obs.allInstances.count) objeto(s))")
