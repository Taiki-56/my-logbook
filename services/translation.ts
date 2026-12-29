"use server";

/**
 * AI Translation server actions.
 *
 * Interacts with the Google GenAI (Gemini) API to translate blog posts
 * and taxonomy tags while enforcing strict JSON output schemas.
 */

import { newTagNamesPrompt, postTranslationPrompt, TagTranslationPrompt } from "@/prompts/translation";
import { newTagNamesSchema, postTranslationSchema, tagTranslationSchema } from "@/schemas/translation";
import { Locale } from "@/types/config";
import { NewTagNames, TranslatedPost, TranslatedTag } from "@/types/translation";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({});
const getPromptLanguage = (lang: Locale) =>
  ({ ja: "Japanese", en: "English", fr: "French", es: "Spanish" })[lang] || lang;

// * Translates a full blog post into the target language using Gemini.
const translatePost = async (targetLang: Locale, sourceData: TranslatedPost): Promise<TranslatedPost> => {
  const lang = getPromptLanguage(targetLang);

  // * Remove trailing empty tags (e.g., <p></p>, <p><br></p>) and whitespaces
  const cleanedHtml = sourceData.html.replace(/(<p><\/p>|<p><br><\/p>|<br>|\s)+$/g, "");
  const cleanSourceData = {
    ...sourceData,
    html: cleanedHtml
  };

  const prompt = postTranslationPrompt(lang, JSON.stringify(cleanSourceData));
  const interaction = await ai.interactions.create({
    model: "gemini-3.5-flash-lite",
    input: prompt,
    generation_config: {
      temperature: 0.4,
      // * Hard limit to prevent excessive token usage
      max_output_tokens: 8192
    },
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: postTranslationSchema
    }
  });
  const resultText = interaction.output_text;

  if (typeof resultText !== "string") {
    throw new Error("Failed to retrieve AI response (output_text is undefined)");
  }

  try {
    return JSON.parse(resultText);
  } catch (error) {
    // ! Log critical parsing errors to prevent silent failures when output is truncated
    console.error("🚨 JSON Parse Error! AI output might be truncated.");
    console.error("Status: ", interaction.status);
    console.error("Usage: ", JSON.stringify(interaction.usage));
    console.error("Total output characters: ", resultText.length);
    console.error("End of output:", resultText.slice(-500));
    throw error;
  }
};

// * Translates an array of missing tags into the target language.
const translateTags = async (targetLang: Locale, missingTags: string[]): Promise<TranslatedTag[]> => {
  if (missingTags.length === 0) return [];

  const lang = getPromptLanguage(targetLang);
  const prompt = TagTranslationPrompt(lang, missingTags);

  const interaction = await ai.interactions.create({
    model: "gemini-3.5-flash",
    input: prompt,
    generation_config: {
      temperature: 0.2
    },
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: tagTranslationSchema
    }
  });

  const resultText = interaction.output_text;
  if (typeof resultText !== "string") {
    throw new Error("Failed to retrieve AI response (output_text is undefined)");
  }

  try {
    return JSON.parse(resultText);
  } catch (error) {
    // ! Log critical parsing errors to prevent silent failures when output is truncated
    console.error("🚨 JSON Parse Error! AI output might be truncated.");
    console.error("Total output characters:", resultText.length);
    console.error("End of output:", resultText.slice(-500));
    throw error;
  }
};

// * Names new tags in every supported language.
const translateNewTags = async (sourceLang: Locale, names: string[]): Promise<NewTagNames[]> => {
  const interaction = await ai.interactions.create({
    model: "gemini-3.5-flash",
    input: newTagNamesPrompt(getPromptLanguage(sourceLang), names),
    generation_config: {
      temperature: 0.2
    },
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: newTagNamesSchema
    }
  });

  const resultText = interaction.output_text;
  if (typeof resultText !== "string") {
    throw new Error("Failed to retrieve AI response (output_text is undefined)");
  }

  return JSON.parse(resultText);
};

export { translateNewTags, translatePost, translateTags };
