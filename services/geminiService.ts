

import { GoogleGenAI, Type, Modality } from "@google/genai";
import { StoryboardScene } from '../types';

if (!process.env.API_KEY) {
    throw new Error("API_KEY environment variable is not set");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

type ScriptInput = string | { data: string; mimeType: string };

export const extractTextFromFile = async (file: {data: string, mimeType: string}): Promise<string> => {
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: {
            parts: [
                { text: "Extract all text content from the provided document. Return only the raw text, with no extra formatting or explanations." },
                { inlineData: { data: file.data, mimeType: file.mimeType } }
            ]
        }
    });
    return response.text.trim();
};

export const editImage = async (
    prompt: string,
    sourceImage: { data: string; mimeType: string },
    referenceImage?: { data: string; mimeType: string },
    watermarkLogo?: { data: string; mimeType: string }
) => {
    const parts: any[] = [
        { inlineData: { data: sourceImage.data, mimeType: sourceImage.mimeType } },
        { text: prompt },
    ];
    if (referenceImage) {
        parts.push({ inlineData: { data: referenceImage.data, mimeType: referenceImage.mimeType } });
    }
    if (watermarkLogo) {
        parts.push({ inlineData: { data: watermarkLogo.data, mimeType: watermarkLogo.mimeType } });
    }

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image-preview',
        contents: { parts: parts },
        config: {
            responseModalities: [Modality.IMAGE, Modality.TEXT],
        },
    });

    let imageUrl: string | null = null;
    let explanation = "Could not process image.";

    for (const part of response.candidates[0].content.parts) {
        if (part.text) {
            explanation = part.text;
        } else if (part.inlineData) {
            const base64ImageBytes: string = part.inlineData.data;
            imageUrl = `data:${part.inlineData.mimeType};base64,${base64ImageBytes}`;
        }
    }
    
    if (!imageUrl) {
        throw new Error("API did not return an image.");
    }

    return { imageUrl, explanation };
};

export const getAudioCleanupExplanation = async (cleanupType: string, fileName: string) => {
    const prompt = `I have an audio file named "${fileName}". I want to apply a "${cleanupType}" process to it. Explain in a brief, professional summary what steps you would take. Focus on techniques like noise reduction, EQ balancing, compression, and any other relevant processes for the selected output style.`;
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
    });
    return response.text;
};

export const generateVideo = async (prompt: string, image?: { data: string; mimeType: string }) => {
    let operation = await ai.models.generateVideos({
        model: 'veo-2.0-generate-001',
        prompt: prompt,
        image: image ? {
            imageBytes: image.data,
            mimeType: image.mimeType,
        } : undefined,
        config: {
            numberOfVideos: 1,
        },
    });

    while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 10000));
        operation = await ai.operations.getVideosOperation({ operation: operation });
    }
    
    const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
    if (!downloadLink) {
        throw new Error("Video generation failed or did not return a link.");
    }
    
    const videoResponse = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
    const blob = await videoResponse.blob();
    return URL.createObjectURL(blob);
};

export const generateStoryboardFromScript = async (scriptOrFile: ScriptInput): Promise<StoryboardScene[]> => {
    const promptText = `Analyze the following script and break it down into a sequence of scenes for a storyboard. For each scene, provide a scene number, a detailed visual description, a suggested camera angle, and a transition to the next scene.`;
    
    const parts: any[] = [];
    if (typeof scriptOrFile === 'string') {
        parts.push({ text: `${promptText}

Script:
---
${scriptOrFile}
---
`});
    } else {
        parts.push({ text: `${promptText}\n\nThe script is provided in the attached document.` });
        parts.push({ inlineData: { data: scriptOrFile.data, mimeType: scriptOrFile.mimeType } });
    }
    
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: { parts },
        config: {
            responseMimeType: 'application/json',
            responseSchema: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        scene: { type: Type.INTEGER, description: "The scene number, starting from 1." },
                        visual_description: { type: Type.STRING, description: "A detailed description of the visuals in the scene." },
                        camera_angle: { type: Type.STRING, description: "Suggested camera angle (e.g., 'Medium Shot', 'Close-up')." },
                        transition: { type: Type.STRING, description: "Transition to the next scene (e.g., 'Cut to', 'Fade out')." },
                    },
                    required: ["scene", "visual_description", "camera_angle", "transition"]
                }
            }
        },
    });
    
    const scenes = JSON.parse(response.text);
    return scenes;
};

export const generateImageForScene = async (description: string): Promise<string> => {
    const response = await ai.models.generateImages({
        model: 'imagen-4.0-generate-001',
        prompt: `Create a cinematic, atmospheric storyboard panel image for the following scene: ${description}`,
        config: {
            numberOfImages: 1,
            outputMimeType: 'image/jpeg',
            aspectRatio: '16:9',
        },
    });
    const base64ImageBytes: string = response.generatedImages[0].image.imageBytes;
    return `data:image/jpeg;base64,${base64ImageBytes}`;
};

export const getBrandingAdvice = async (prompt: string, history: {message: string, role: "user" | "model"}[]) => {
    const chat = ai.chats.create({
        model: 'gemini-2.5-flash',
        config: {
            systemInstruction: 'You are an expert branding and digital marketing advisor. Provide clear, actionable, and step-by-step advice. Use formatting like markdown for lists and bold text to improve readability.',
        },
        history: history.map(item => ({ role: item.role, parts: [{ text: item.message }] }))
    });
    const response = await chat.sendMessage({ message: prompt });
    return response.text;
};

export const describeImageStyle = async (image: { data: string; mimeType: string }): Promise<string> => {
    const prompt = "Describe the artistic style of this image in a concise phrase. For example: 'cinematic with high contrast and teal/orange grading', 'anime illustration with vibrant colors', 'photorealistic portrait with soft lighting'.";
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: {
            parts: [
                { inlineData: { data: image.data, mimeType: image.mimeType } },
                { text: prompt },
            ]
        },
    });
    return response.text.trim();
};

export const generateImageWithStyle = async (
    prompt: string,
    style: string,
    referenceImage?: { data: string; mimeType: string },
    assetToIncorporate?: { data: string; mimeType: string }
): Promise<string> => {
    
    if (assetToIncorporate) {
        let finalPrompt = `Generate a high-quality image based on the following prompt: "${prompt}".\n\n`;
        finalPrompt += `The desired artistic style is: ${style}.\n\n`;

        const parts: any[] = [];

        finalPrompt += "An asset (e.g., a logo, character, or object) has been provided as the first attached image. You MUST incorporate this asset naturally and seamlessly into the generated scene.\n\n";
        parts.push({ inlineData: { data: assetToIncorporate.data, mimeType: assetToIncorporate.mimeType } });

        if (referenceImage) {
            finalPrompt += "A second image has been provided as a style reference. Use its color palette, mood, and overall aesthetic for the final image. Do not include the content of the style reference image, only its style.\n\n";
            parts.push({ inlineData: { data: referenceImage.data, mimeType: referenceImage.mimeType } });
        }
        
        parts.unshift({ text: finalPrompt });

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image-preview',
            contents: { parts: parts },
            config: {
                responseModalities: [Modality.IMAGE],
            },
        });

        for (const part of response.candidates[0].content.parts) {
            if (part.inlineData) {
                const base64ImageBytes: string = part.inlineData.data;
                return `data:${part.inlineData.mimeType};base64,${base64ImageBytes}`;
            }
        }
    
        throw new Error("API did not return an image when trying to incorporate an asset.");

    } else {
        let finalPrompt = prompt;
        
        switch (style) {
            case 'photorealistic':
                finalPrompt = `A photorealistic, high-detail image of: ${prompt}`;
                break;
            case 'cinematic':
                finalPrompt = `A cinematic, film-still quality image with dramatic lighting of: ${prompt}`;
                break;
            case 'anime':
                finalPrompt = `A vibrant, high-quality anime style illustration of: ${prompt}`;
                break;
            case 'illustration':
                finalPrompt = `A detailed digital illustration of: ${prompt}`;
                break;
            case 'branding_mockup':
                finalPrompt = `A branding mockup on a clean background featuring: ${prompt}`;
                break;
        }

        if (referenceImage) {
            const styleDescription = await describeImageStyle(referenceImage);
            finalPrompt += `. The image should be in the style of: ${styleDescription}.`;
        }

        const response = await ai.models.generateImages({
            model: 'imagen-4.0-generate-001',
            prompt: finalPrompt,
            config: {
                numberOfImages: 1,
                outputMimeType: 'image/jpeg',
                aspectRatio: '1:1',
            },
        });
        
        const base64ImageBytes: string = response.generatedImages[0].image.imageBytes;
        return `data:image/jpeg;base64,${base64ImageBytes}`;
    }
};

export const generatePoster = async (
    prompt: string,
    layout: string,
    templateStyle: string,
    referenceImage?: { data: string; mimeType: string },
    brandAssets?: { data: string; mimeType: string }[]
): Promise<string> => {
    let finalPrompt = `Generate a high-resolution, print-ready (300 DPI) poster based on the following instructions.\n\n`;
    finalPrompt += `## Poster Content\nInclude all the following text and details in the poster:\n"${prompt}"\n\n`;

    if (templateStyle) {
        finalPrompt += `## Template Style\nDesign the poster based on this template description: "${templateStyle}"\n\n`;
    } else {
        finalPrompt += `## Template Style\nCreate a unique, visually appealing, and professional design from scratch.\n\n`;
    }

    let layoutPrompt: string;
    let customDimensions = false;
    let width = 0, height = 0;

    if (layout.startsWith('custom:')) {
        customDimensions = true;
        const dimensions = layout.split(':')[1];
        const unitMatch = dimensions.match(/[a-z]+$/);
        const unit = unitMatch ? unitMatch[0] : 'px';
        const numbers = dimensions.replace(unit, '');
        [width, height] = numbers.split('x').map(Number);
        layoutPrompt = `The required dimensions are: ${width}${unit} x ${height}${unit}.`;
    } else {
        layoutPrompt = `The required layout is: ${layout}.`;
    }

    finalPrompt += `## Layout\n${layoutPrompt}\n\n`;

    const parts: any[] = [];
    
    if (referenceImage) {
        finalPrompt += "## Style Reference\nAn image has been provided as a style reference. Use its color palette, mood, and overall aesthetic for the poster design. This is the first image attached.\n\n";
        parts.push({ inlineData: { data: referenceImage.data, mimeType: referenceImage.mimeType } });
    }
    
    if (brandAssets && brandAssets.length > 0) {
        finalPrompt += `## Brand Assets\n${brandAssets.length} brand asset(s) (e.g., logos, images) have been provided. They MUST be cleanly and professionally incorporated into the poster design. They are attached following the style reference image (if any).\n`;
        brandAssets.forEach(asset => {
             parts.push({ inlineData: { data: asset.data, mimeType: asset.mimeType } });
        });
    }

    parts.unshift({ text: finalPrompt });

    if (!referenceImage && (!brandAssets || brandAssets.length === 0)) {
        let aspectRatio = '1:1';
        if (customDimensions && width > 0 && height > 0) {
             const ratio = width / height;
             const supportedRatios = [
                { name: '1:1', val: 1 },
                { name: '9:16', val: 9 / 16 },
                { name: '16:9', val: 16 / 9 },
                { name: '3:4', val: 3 / 4 },
                { name: '4:3', val: 4 / 3 },
            ];
            const closest = supportedRatios.reduce((prev, curr) => 
                (Math.abs(curr.val - ratio) < Math.abs(prev.val - ratio) ? curr : prev)
            );
            aspectRatio = closest.name;
        } else if (layout === 'portrait') {
            aspectRatio = '9:16';
        } else if (layout === 'landscape' || layout === 'a2') {
            aspectRatio = '16:9';
        }

        const response = await ai.models.generateImages({
            model: 'imagen-4.0-generate-001',
            prompt: finalPrompt,
            config: {
                numberOfImages: 1,
                outputMimeType: 'image/png',
                aspectRatio: aspectRatio,
            },
        });
        const base64ImageBytes: string = response.generatedImages[0].image.imageBytes;
        return `data:image/png;base64,${base64ImageBytes}`;
    }

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image-preview',
        contents: { parts: parts },
        config: {
            responseModalities: [Modality.IMAGE],
        },
    });

    for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
            const base64ImageBytes: string = part.inlineData.data;
            return `data:${part.inlineData.mimeType};base64,${base64ImageBytes}`;
        }
    }
    
    throw new Error("API did not return an image for the poster.");
};

export const generateSceneImage = async (
    description: string,
    style: 'storyboard' | 'comic' | 'anime' | 'manga',
    colors: string,
    format: 'portrait' | 'landscape'
): Promise<string> => {
    const aspectRatio = format === 'portrait' ? '9:16' : '16:9';
    let stylePrompt = '';
    switch (style) {
        case 'storyboard':
            stylePrompt = 'A cinematic, atmospheric storyboard panel image.';
            break;
        case 'comic':
            stylePrompt = 'A vibrant, American-style comic book panel.';
            break;
        case 'anime':
             stylePrompt = 'A colorful, high-quality anime scene still.';
             break;
        case 'manga':
            stylePrompt = 'A black and white manga panel with screen tones and dynamic lines.';
            break;
    }

    const finalPrompt = `${stylePrompt} The scene should visually represent: "${description}". The color theme should be "${colors}".`;

    const response = await ai.models.generateImages({
        model: 'imagen-4.0-generate-001',
        prompt: finalPrompt,
        config: {
            numberOfImages: 1,
            outputMimeType: 'image/jpeg',
            aspectRatio: aspectRatio,
        },
    });
    const base64ImageBytes: string = response.generatedImages[0].image.imageBytes;
    return `data:image/jpeg;base64,${base64ImageBytes}`;
};

export const generateAnimeMangaPage = async (
    script: string,
    style: 'anime_color' | 'manga_bw',
    theme: string,
    characters: string,
    dialogue: string
): Promise<string> => {
    const styleDescription = style === 'anime_color'
        ? 'a full-color anime style'
        : 'a black and white manga style with screen tones';

    const dialogueInstructions = dialogue.trim()
        ? `
Dialogue for this page (place this text in speech bubbles):
---
${dialogue}
---

Instructions:
1. Arrange the scenes from the script into a dynamic, multi-panel layout on a single page.
2. Illustrate the action described in the script.
3. Draw the characters consistently according to their descriptions. Maintain a consistent art style and character design throughout all panels on the page.
4. IMPORTANT: You MUST place the provided dialogue text into clean, legible speech bubbles on the page. The text should be clear and well-integrated with the artwork. Match the dialogue to the characters and scenes.
5. The final output must be a single, cohesive comic page image.`
        : `
Instructions:
1. Arrange the scenes from the script into a dynamic, multi-panel layout on a single page.
2. Illustrate the action and dialogue described in the script.
3. Draw the characters consistently according to their descriptions. Maintain a consistent art style and character design throughout all panels on the page.
4. IMPORTANT: Include empty speech bubbles or captions boxes where dialogue or narration occurs in the script. Do not write any text in these bubbles.
5. The final output must be a single, cohesive comic page image.`;


    const prompt = `Create a full comic book page in ${styleDescription}.
Theme: ${theme}.

Characters to include:
---
${characters}
---

Script for this page (describes the action):
---
${script}
---
${dialogueInstructions}`;

    const response = await ai.models.generateImages({
        model: 'imagen-4.0-generate-001',
        prompt: prompt,
        config: {
            numberOfImages: 1,
            outputMimeType: 'image/png',
            aspectRatio: '9:16', // Portrait is standard for comic pages
        },
    });
    const base64ImageBytes: string = response.generatedImages[0].image.imageBytes;
    return `data:image/png;base64,${base64ImageBytes}`;
};