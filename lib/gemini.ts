import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY! });

export interface CompanyIntel {
  name: string;
  industry: string;
  registration: {
    entityType: string;
    incorporationDate: string;
    jurisdiction: string;
    registrationNumber: string;
    status: string;
  };
  leadership: {
    role: string;
    name: string;
    bio: string;
    email?: string;
    linkedin?: string;
    details?: string;
    emailVerified?: boolean;
  }[];
  shareholders: {
    name: string;
    percentage: string;
    type: string;
    contact?: string;
  }[];
  contact: {
    address: string;
    phone: string;
    email: string;
    website: string;
  };
  relatedCompanies: {
    name: string;
    reason: string;
    relationship: 'Competitor' | 'Subsidiary' | 'Parent' | 'Partner' | 'Leadership Overlap';
  }[];
  summary: string;
}

function extractJson(text: string) {
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  
  if (firstBrace === -1 || lastBrace === -1 || lastBrace < firstBrace) {
    return null;
  }

  // Try the most likely candidate: everything from first to last brace
  const candidate = text.substring(firstBrace, lastBrace + 1);
  try {
    return JSON.parse(candidate);
  } catch (e) {
    // If greedy fails, try to find a balanced object from the start
    let depth = 0;
    let inString = false;
    let escape = false;

    for (let i = firstBrace; i < text.length; i++) {
      const char = text[i];
      
      if (escape) {
        escape = false;
        continue;
      }

      if (char === '\\') {
        escape = true;
        continue;
      }

      if (char === '"') {
        inString = !inString;
        continue;
      }

      if (!inString) {
        if (char === '{') depth++;
        if (char === '}') {
          depth--;
          if (depth === 0) {
            try {
              return JSON.parse(text.substring(firstBrace, i + 1));
            } catch (innerE) {
              // Not this one, keep looking
            }
          }
        }
      }
    }
  }
  return null;
}

function handleAiError(error: any, context: string): never {
  console.error(`${context} Failure:`, error);
  
  const message = error instanceof Error ? error.message : String(error);
  
  if (message.includes("429") || message.toLowerCase().includes("quota")) {
    throw new Error("Rate limit exceeded. Intelligence gathering is temporarily throttled. Please wait a moment before the next reconnaissance.");
  }
  
  if (message.includes("404")) {
    throw new Error("Intelligence service unreachable (404). This may be a temporary outage or configuration error.");
  }

  if (message.includes("SAFETY")) {
    throw new Error("The intelligence stream was blocked by safety filters. The target entity or search terms may be restricted.");
  }

  throw new Error(error instanceof Error ? error.message : `Operational Failure: ${context} attempted but the collection stream was compromised.`);
}

export async function fetchCompanyIntel(companyName: string): Promise<CompanyIntel> {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: `Perform a focused OSINT reconnaissance into "${companyName}". 
      Strategy: Execute 1-2 broad Google searches to gather primary corporate data. Do NOT perform recursive tool calls for every minor data point. If a detail (like a specific bio or exact shareholder percentage) is not found in the initial 2 search passes, provide your best reasoned estimation or mark as "Not identifiable".
      
      Collection Requirements:
      1. CORP DATA: Registration, incorporation, headquarters, industry.
      2. LEADERSHIP: CEO, CFO, and Directors. Include LinkedIn URLs and estimated professional emails.
      3. OWNERSHIP: Primary shareholders.
      4. CONTACT: Corporate channels.
      5. ECOSYSTEM: 3-5 related companies.
      
      Return a comprehensive JSON object strictly following this structure:
      {
        "name": string,
        "industry": string,
        "registration": { "entityType": string, "incorporationDate": string, "jurisdiction": string, "registrationNumber": string, "status": string },
        "leadership": [{ "role": string, "name": string, "bio": string, "email": string, "linkedin": string, "details": string, "emailVerified": boolean }],
        "shareholders": [{ "name": string, "percentage": string, "type": string, "contact": string }],
        "contact": { "address": string, "phone": string, "email": string, "website": string },
        "relatedCompanies": [{ "name": string, "reason": string, "relationship": "Competitor" | "Subsidiary" | "Parent" | "Partner" | "Leadership Overlap" }],
        "summary": string
      }
      
      You MUST provide email addresses for core leadership. Use common patterns (e.g. first.last@company.com) if not publicly explicit.`,
      config: {
        tools: [{ googleSearch: {} }],
        toolConfig: { includeServerSideToolInvocations: true }
      }
    });

    const text = response.text;
    if (!text) {
      const reason = response.candidates?.[0]?.finishReason;
      console.warn("OSINT Empty Response. Reason:", reason);
      
      // Fallback: If text is empty but parts exist, try to join them
      const partsText = response.candidates?.[0]?.content?.parts
        ?.map(p => p.text)
        .filter(Boolean)
        .join("\n");
      
      if (partsText) {
        const data = extractJson(partsText);
        if (data) return data;
      }

      const reasonStr = String(reason);
      if (reasonStr === "TOO_MANY_TOOL_CALLS") {
        throw new Error("The reconnaissance operation triggered too many external searches. Please try again with a more specific company name.");
      }
      if (reasonStr === "SAFETY" || reasonStr === "BLOCKLIST") {
        throw new Error("The intelligence gathering was blocked for safety or internal policy reasons. The target may be protected.");
      }
      if (reasonStr === "RECITATION") {
        throw new Error("The intelligence stream was terminated due to copyright/recitation filters.");
      }

      throw new Error(`The reconnaissance stream returned no results (Status: ${reasonStr || 'UNKNOWN'}). This usually happens when the intelligence gathering is blocked or rate limited.`);
    }
    
    const data = extractJson(text);
    if (!data) {
      throw new Error("Failed to parse intelligence data. The model returned an unstructured report instead of a tactical data packet.");
    }
    
    return data;
  } catch (error) {
    handleAiError(error, "OSINT Retrieval");
  }
}

export async function findLinkedInProfile(personName: string, companyName: string): Promise<string | null> {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: `Locate the official LinkedIn profile URL for "${personName}" who works at (or is associated with) "${companyName}". 
      Use ONE search query only. Return ONLY a JSON object with the "url" key. If not found, return {"url": null}.`,
      config: {
        tools: [{ googleSearch: {} }],
        toolConfig: { includeServerSideToolInvocations: true }
      }
    });

    const text = response.text;
    if (!text) return null;
    const data = extractJson(text);
    return data?.url || null;
  } catch (error) {
    console.error("LinkedIn Recon Failure:", error);
    return null;
  }
}

export async function findCompanyContact(companyName: string): Promise<{ phone: string; name: string } | null> {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: `Identify the primary mobile phone number for the Director/CEO or official corporate contact for "${companyName}". 
      Use ONE search query only. Return ONLY a JSON object with "phone" and "name" keys. If not found, return {"phone": null, "name": null}.`,
      config: {
        tools: [{ googleSearch: {} }],
        toolConfig: { includeServerSideToolInvocations: true }
      }
    });

    const text = response.text;
    if (!text) return null;
    return extractJson(text);
  } catch (error) {
    console.error("Direct Contact Recon Failure:", error);
    return null;
  }
}

