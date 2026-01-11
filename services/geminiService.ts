
import { GoogleGenAI, Type } from "@google/genai";
import { GameTheme, GameFeedback, LevelBrief } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const generateTheme = async (): Promise<GameTheme> => {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: "Generate a creative and funny theme for a multi-level mouse clicking game. Include a name, a main emoji, a target emoji, a Tailwind background color (e.g., bg-indigo-900), a Tailwind accent color (e.g., text-yellow-400), and a short description.",
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          emoji: { type: Type.STRING },
          targetEmoji: { type: Type.STRING },
          backgroundColor: { type: Type.STRING },
          accentColor: { type: Type.STRING },
          description: { type: Type.STRING },
        },
        required: ["name", "emoji", "targetEmoji", "backgroundColor", "accentColor", "description"],
      },
    },
  });

  return JSON.parse(response.text.trim());
};

export const generateLevelBrief = async (level: number, themeName: string): Promise<LevelBrief> => {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `The player is on Level ${level} of a clicking game themed "${themeName}". Generate a funny 'Mission Brief'. Include a title, a short 'objective' (why they are clicking), and a sarcastic 'commentary' about the escalating difficulty.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          objective: { type: Type.STRING },
          commentary: { type: Type.STRING },
        },
        required: ["title", "objective", "commentary"],
      },
    },
  });
  return JSON.parse(response.text.trim());
};

export const getPerformanceFeedback = async (score: number, theme: string, level: number): Promise<GameFeedback> => {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `The player just finished Level ${level} of "${theme}". They scored ${score} total session points. Give them a witty rank and a short comment.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          comment: { type: Type.STRING },
          rank: { type: Type.STRING },
        },
        required: ["comment", "rank"],
      },
    },
  });

  return JSON.parse(response.text.trim());
};
