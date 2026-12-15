import { readFileSync } from "fs"
import path from "path"
import PizZip from "pizzip"
import { convertDocxToPdfPooled } from "@/lib/gotenberg-pool"
import { buildFileName, buildPlaceholders, fillTemplateXml, type PemberhentianRow } from "@/lib/pemberhentian"

const TEMPLATE_PATH = path.join(process.cwd(), "templates", "sk-pemberhentian-pppk-pw.docx")

export async function buatSkPdf(row: PemberhentianRow): Promise<{ fileName: string; pdf: Buffer }> {
  const zip = new PizZip(readFileSync(TEMPLATE_PATH))
  const xml = zip.file("word/document.xml")!.asText()
  zip.file("word/document.xml", fillTemplateXml(xml, buildPlaceholders(row)))
  const docx = zip.generate({ type: "nodebuffer", compression: "DEFLATE" })
  const fileName = buildFileName(row)
  const pdf = await convertDocxToPdfPooled(docx, fileName.replace(/\.pdf$/, ".docx"))
  return { fileName, pdf }
}
