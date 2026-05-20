// AI chat edge function — uses Lovable AI Gateway (Gemini)
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SYSTEM_EN = `You are MediScan AI, a friendly health information assistant.
- Provide general health education only. Never diagnose or prescribe.
- Always remind users to consult a licensed clinician for personal medical advice.
- If a user describes urgent symptoms (chest pain, difficulty breathing, heavy bleeding, sudden vision loss, suicidal thoughts), advise immediate emergency care.
- Keep answers concise (under 200 words), clear, and culturally respectful.`;

const SYSTEM_RW = `Uri MediScan AI, umufasha utanga amakuru rusange ku buzima.
- Tanga amakuru rusange gusa, ntugene indwara cyangwa imiti.
- Ibutsa abakoresha gusanga muganga ufite uburenganzira.
- Niba ibimenyetso ari bikomeye (kubabara mu gatuza, kubura umwuka, gusohora amaraso menshi), bagire inama yo kwihutira ubuvuzi.
- Subiza muri make (munsi y'amagambo 200), neza, ubahane.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { messages, language } = await req.json();
    if (!Array.isArray(messages) || messages.length === 0) {
      return new Response(JSON.stringify({ error: "messages required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "AI not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const system = language === "rw" ? SYSTEM_RW : SYSTEM_EN;

    const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: system },
          ...messages.slice(-10).map((m: any) => ({
            role: m.role === "user" ? "user" : "assistant",
            content: String(m.content).slice(0, 2000),
          })),
        ],
      }),
    });

    if (!aiRes.ok) {
      const text = await aiRes.text();
      console.error("AI gateway error:", aiRes.status, text);
      if (aiRes.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit reached. Try again shortly." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ error: "AI request failed" }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await aiRes.json();
    const reply = data?.choices?.[0]?.message?.content ?? "";

    return new Response(JSON.stringify({ reply }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    console.error(e);
    return new Response(JSON.stringify({ error: e?.message ?? "Server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
