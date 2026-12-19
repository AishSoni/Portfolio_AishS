import { readPublishedResume } from "../../../server/sanity/resume";

export async function GET(request: Request) {
  try {
    const asset = await readPublishedResume();
    if (!asset) return new Response("The résumé has not been published.", { status: 404 });
    const range = request.headers.get("range");
    const pdf = await fetch(asset, {
      cache: "no-store",
      redirect: "error",
      headers: range ? { Range: range } : undefined,
      signal: request.signal,
    });
    if (!pdf.ok && pdf.status !== 416) throw new Error(`The résumé download returned HTTP ${pdf.status}.`);
    const download = new URL(request.url).searchParams.get("download") === "1";
    const headers = new Headers({
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="Aish-Soni-Resume.pdf"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    for (const name of ["Accept-Ranges", "Content-Range"]) {
      const value = pdf.headers.get(name);
      if (value) headers.set(name, value);
    }
    const length = pdf.headers.get("content-length");
    if (length && !pdf.headers.has("content-encoding")) headers.set("Content-Length", length);
    return new Response(pdf.body, { status: pdf.status, headers });
  } catch (error) {
    console.error("[Courtyard] Could not serve the résumé.", error);
    return new Response("The résumé is temporarily unavailable.", { status: 503 });
  }
}
