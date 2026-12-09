// Fonction Netlify : la clé GEMINI_API_KEY reste côté serveur uniquement.
import { GoogleGenAI } from '@google/genai';

const SYSTEM = `Tu es un assistant pédagogique pour des étudiants en médecine vétérinaire en Algérie.
Règles : appuie-toi UNIQUEMENT sur le cours fourni ; n'invente aucune information, aucun chiffre, aucune dose ;
si la réponse n'est pas dans le cours, dis-le clairement. Réponds dans la langue demandée par la consigne
(par défaut en arabe simple et organisé : titres courts, listes, points à retenir), en gardant les termes
scientifiques en français ou en latin entre parenthèses.`;

const MODEL = () => process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
export default async (req) => {
  if (req.method === 'GET') {
    if (!new URL(req.url).searchParams.has('test')) return Response.json({ ok: true });
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const r = await ai.models.generateContent({ model: MODEL(), contents: 'Dis bonjour en un mot.' });
      return Response.json({ ok: true, model: MODEL(), reponse: r.text });
    } catch (e) {
      return Response.json({ ok: false, model: MODEL(), cle_presente: !!process.env.GEMINI_API_KEY, erreur: String(e?.message || e).slice(0, 400) }, { status: 500 });
    }
  }
  if (req.method !== 'POST') return Response.json({ error: 'POST uniquement' }, { status: 405 });
  try {
    const { prompt, images = [], json } = await req.json();
    if (!prompt || typeof prompt !== 'string' || prompt.length > 200000)
      return Response.json({ error: 'requête invalide' }, { status: 400 });

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const parts = [
      { text: prompt },
      ...images.slice(0, 4).map(i => ({ inlineData: { mimeType: i.m || 'image/jpeg', data: i.d } }))
    ];
    const r = await ai.models.generateContent({
      model: MODEL(),
      contents: [{ role: 'user', parts }],
      config: {
        systemInstruction: SYSTEM,
        temperature: 0.2,
        ...(json ? { responseMimeType: 'application/json' } : {})
      }
    });
    return Response.json({ text: r.text || '' });
  } catch (e) {
    const status = e?.status === 429 ? 429 : 500;
    return Response.json({ error: String(e?.message || e).slice(0, 300) }, { status });
  }
};

export const config = { path: '/api/ai' };
