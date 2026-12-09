// Fonction Netlify : la clé GEMINI_API_KEY reste côté serveur uniquement.
import { GoogleGenAI } from '@google/genai';

const SYSTEM = `Tu es un assistant pédagogique pour des étudiants en médecine vétérinaire en Algérie.
Règles : appuie-toi UNIQUEMENT sur le cours fourni ; n'invente aucune information, aucun chiffre, aucune dose ;
si la réponse n'est pas dans le cours, dis-le clairement. Réponds dans la langue demandée par la consigne
(par défaut en arabe simple et organisé : titres courts, listes, points à retenir), en gardant les termes
scientifiques en français ou en latin entre parenthèses.`;

export default async (req) => {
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
      model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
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
    return Response.json({ error: status === 429 ? 'limite atteinte' : 'erreur serveur' }, { status });
  }
};

export const config = { path: '/api/ai' };
