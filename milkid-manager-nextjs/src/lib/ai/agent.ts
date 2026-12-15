import { getAIConfig } from './config';
import { buildSystemPrompt } from './system-prompt';
import { AI_TOOL_REGISTRY, executeAllowedTool } from './tool-registry';
import type { AILanguage, BusinessAIResponse } from './types';

interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export async function runMilkidAgent(params: {
  message: string;
  language: AILanguage;
  history: ChatTurn[];
}): Promise<BusinessAIResponse> {
  const config = getAIConfig();
  const requestId = `ai-${Date.now()}`;
  const resolvedLang: 'en' | 'ta' | 'tanglish' =
    params.language === 'ta'
      ? 'ta'
      : params.language === 'tanglish'
        ? 'tanglish'
        : 'en';

  if (!config.enabled) {
    return {
      requestId,
      answer:
        'AI Assistant is currently disabled. All Milkid business management features remain available.',
      language: resolvedLang,
      status: 'error',
      generatedAt: new Date().toISOString(),
    };
  }

  const systemPrompt = buildSystemPrompt(params.language);
  const toolsUsed: string[] = [];

  if (config.provider === 'gemini') {
    const declarations = Object.values(AI_TOOL_REGISTRY).map(t => ({
      name: t.name,
      description: t.description,
      parameters: t.parameters,
    }));

    const contents: Array<Record<string, unknown>> = [
      ...params.history.slice(-6).map(h => ({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.content }],
      })),
      { role: 'user', parts: [{ text: params.message }] },
    ];

    for (let step = 0; step <= config.maxToolCalls; step++) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${config.model}:generateContent?key=${config.apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(config.timeoutMs),
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            tools: [{ functionDeclarations: declarations }],
            generationConfig: { maxOutputTokens: config.maxOutputTokens },
          }),
        },
      );

      if (!res.ok) {
        throw new Error(`AI provider returned HTTP ${res.status}`);
      }

      const data = (await res.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{
              text?: string;
              functionCall?: { name: string; args?: unknown };
            }>;
          };
        }>;
      };

      const parts = data.candidates?.[0]?.content?.parts ?? [];
      const callPart = parts.find(p => p.functionCall);

      if (callPart?.functionCall && step < config.maxToolCalls) {
        const { name, args } = callPart.functionCall;
        toolsUsed.push(name);
        const result = await executeAllowedTool(name, args);
        contents.push({ role: 'model', parts: [callPart] });
        contents.push({
          role: 'user',
          parts: [{ functionResponse: { name, response: { result } } }],
        });
        continue;
      }

      const answer = parts.map(p => p.text ?? '').join('').trim();
      return {
        requestId,
        answer: answer || 'No response generated.',
        language: resolvedLang,
        status: 'success',
        toolsUsed,
        generatedAt: new Date().toISOString(),
      };
    }
  } else {
    const tools = Object.values(AI_TOOL_REGISTRY).map(t => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description,
        parameters: t.parameters,
      },
    }));

    const messages: Array<Record<string, unknown>> = [
      { role: 'system', content: systemPrompt },
      ...params.history.slice(-6).map(h => ({ role: h.role, content: h.content })),
      { role: 'user', content: params.message },
    ];

    for (let step = 0; step <= config.maxToolCalls; step++) {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(config.timeoutMs),
        body: JSON.stringify({
          model: config.model,
          messages,
          tools,
          max_tokens: config.maxOutputTokens,
        }),
      });

      if (!res.ok) {
        throw new Error(`AI provider returned HTTP ${res.status}`);
      }

      const data = (await res.json()) as {
        choices?: Array<{
          message?: {
            content?: string | null;
            tool_calls?: Array<{
              id: string;
              function: { name: string; arguments: string };
            }>;
          };
        }>;
      };

      const msg = data.choices?.[0]?.message;
      const toolCalls = msg?.tool_calls ?? [];

      if (toolCalls.length > 0 && step < config.maxToolCalls) {
        messages.push({ role: 'assistant', content: msg?.content ?? null, tool_calls: toolCalls });
        for (const tc of toolCalls) {
          toolsUsed.push(tc.function.name);
          const parsedArgs = tc.function.arguments ? JSON.parse(tc.function.arguments) : {};
          const result = await executeAllowedTool(tc.function.name, parsedArgs);
          messages.push({
            role: 'tool',
            tool_call_id: tc.id,
            content: JSON.stringify(result),
          });
        }
        continue;
      }

      return {
        requestId,
        answer: (msg?.content ?? '').trim() || 'No response generated.',
        language: resolvedLang,
        status: 'success',
        toolsUsed,
        generatedAt: new Date().toISOString(),
      };
    }
  }

  return {
    requestId,
    answer: 'Reached maximum tool call limit. Please try a more specific question.',
    language: resolvedLang,
    status: 'partial',
    toolsUsed,
    generatedAt: new Date().toISOString(),
  };
}
