export const dynamic = "force-dynamic";

// Informa só SE existe chave no servidor. A chave em si nunca sai daqui.
export function GET() {
  return Response.json({ serverKey: !!process.env.GEMINI_API_KEY });
}
