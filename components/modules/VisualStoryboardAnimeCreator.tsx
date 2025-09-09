

import React, { useState } from 'react';
import Button from '../ui/Button';
import Spinner from '../ui/Spinner';
import * as geminiService from '../../services/geminiService';
import { StoryboardScene } from '../../types';
import FileUpload from '../ui/FileUpload';

type Mode = 'storyboard' | 'anime';
type StoryboardStyle = 'storyboard' | 'comic' | 'anime' | 'manga';
type AnimeStyle = 'anime_color' | 'manga_bw';

const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = error => reject(error);
    });
};

const VisualStoryboardAnimeCreator: React.FC = () => {
    const [mode, setMode] = useState<Mode>('storyboard');
    const [script, setScript] = useState('');
    const [scriptFile, setScriptFile] = useState<File | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [storyboardResults, setStoryboardResults] = useState<StoryboardScene[]>([]);
    const [animeResult, setAnimeResult] = useState<string | null>(null);
    const [progressMessage, setProgressMessage] = useState('');

    const [storyboardStyle, setStoryboardStyle] = useState<StoryboardStyle>('storyboard');
    const [storyboardColors, setStoryboardColors] = useState('Cinematic, high contrast, teal and orange');
    const [storyboardFormat, setStoryboardFormat] = useState<'portrait' | 'landscape'>('landscape');
    const [storyboardImageFormat, setStoryboardImageFormat] = useState('jpeg');

    const [animeStyle, setAnimeStyle] = useState<AnimeStyle>('anime_color');
    const [animeTheme, setAnimeTheme] = useState('Neon, cyberpunk, rainy city');
    const [animeCharacters, setAnimeCharacters] = useState('MC: A young detective with a trench coat and a cybernetic eye.\nSidekick: A small, floating robot companion that glows blue.');
    const [animeDialogue, setAnimeDialogue] = useState('');
    const [animeDownloadFormat, setAnimeDownloadFormat] = useState('png');

    const handleScriptUpload = (file: File) => {
        const fileType = file.type;
        const fileName = file.name.toLowerCase();

        if (fileType.startsWith('text/')) {
            const reader = new FileReader();
            reader.onload = (e) => {
                setScript(e.target?.result as string);
                setScriptFile(null);
            };
            reader.readAsText(file);
        } else if (fileType === 'application/pdf' || fileName.endsWith('.doc') || fileName.endsWith('.docx')) {
            setScript('');
            setScriptFile(file);
        } else {
            setError('Unsupported file type. Please upload TXT, MD, PDF, DOC, or DOCX.');
        }
    };

    const handleGenerate = async () => {
        if (!script.trim() && !scriptFile) {
            setError('Please provide a script or upload a file.');
            return;
        }
        setIsLoading(true);
        setStoryboardResults([]);
        setAnimeResult(null);
        setError(null);

        try {
            if (mode === 'storyboard') {
                let scriptData: string | { data: string; mimeType: string };
                if (scriptFile) {
                    setProgressMessage('Processing script file...');
                    const fileBase64Data = await fileToBase64(scriptFile);
                    scriptData = { data: fileBase64Data, mimeType: scriptFile.type };
                } else {
                    scriptData = script;
                }

                setProgressMessage('Breaking down script into scenes...');
                const scenes = await geminiService.generateStoryboardFromScript(scriptData);
                setStoryboardResults(scenes);

                for (let i = 0; i < scenes.length; i++) {
                    setProgressMessage(`Generating image for scene ${i + 1} of ${scenes.length}...`);
                    const imageUrl = await geminiService.generateSceneImage(scenes[i].visual_description, storyboardStyle, storyboardColors, storyboardFormat);
                    setStoryboardResults(prev => {
                        const newResults = [...prev];
                        newResults[i].image_url = imageUrl;
                        return newResults;
                    });
                }
            } else { // anime mode
                let finalScript = script;
                if (scriptFile) {
                    setProgressMessage('Extracting text from your script file...');
                    const fileBase64Data = await fileToBase64(scriptFile);
                    finalScript = await geminiService.extractTextFromFile({ data: fileBase64Data, mimeType: scriptFile.type });
                }

                if (!finalScript.trim()) {
                    setError('Script is empty or text could not be extracted from file.');
                    setIsLoading(false);
                    return;
                }
                
                setProgressMessage('Generating your anime/manga page...');
                const pageImageUrl = await geminiService.generateAnimeMangaPage(finalScript, animeStyle, animeTheme, animeCharacters, animeDialogue);
                setAnimeResult(pageImageUrl);
            }
        } catch (err) {
            console.error(err);
            setError('An error occurred during generation. Please try again.');
        } finally {
            setIsLoading(false);
            setProgressMessage('');
        }
    };
    
    const handleDownloadScene = (scene: StoryboardScene) => {
        if (!scene.image_url) return;

        const link = document.createElement('a');
        const format = storyboardImageFormat;

        if (format === 'jpeg') {
            link.href = scene.image_url;
            link.download = `scene_${scene.scene}.jpeg`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } else { // 'png'
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext('2d');
                if (ctx) {
                    ctx.drawImage(img, 0, 0);
                    link.href = canvas.toDataURL('image/png');
                    link.download = `scene_${scene.scene}.png`;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                }
            };
            img.src = scene.image_url;
        }
    };
    
    const handleDownloadAnimePage = () => {
        if (!animeResult) return;
    
        const link = document.createElement('a');
        const fileName = `anime_page.${animeDownloadFormat}`;
    
        if (animeDownloadFormat === 'png') {
            link.href = animeResult;
            link.download = fileName;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } else if (animeDownloadFormat === 'jpeg') {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext('2d');
                if (ctx) {
                    ctx.fillStyle = '#FFFFFF';
                    ctx.fillRect(0, 0, canvas.width, canvas.height);
                    ctx.drawImage(img, 0, 0);
                    link.href = canvas.toDataURL('image/jpeg', 0.9);
                    link.download = fileName;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                }
            };
            img.src = animeResult;
        } else if (animeDownloadFormat === 'pdf') {
            const printWindow = window.open('', '_blank');
            if (printWindow) {
                printWindow.document.write(`
                    <html><head><title>${fileName}</title>
                    <style>@page { size: auto; margin: 0; } body { margin: 0; } img { width: 100%; height: auto; display: block; }</style>
                    </head><body><img src="${animeResult}" /></body></html>
                `);
                printWindow.document.close();
                printWindow.focus();
                setTimeout(() => {
                    printWindow.print();
                    printWindow.close();
                }, 500);
            }
        }
    };

    const handleDownloadPdf = () => {
        const printWindow = window.open('', '_blank');
        if (printWindow) {
            let content = '<html><head><title>Storyboard</title>';
            content += `<style>
                    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; margin: 1in; color: #333; }
                    .scene-container { page-break-inside: avoid; border: 1px solid #ddd; padding: 1rem; margin-bottom: 2rem; border-radius: 8px; }
                    .scene-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem; align-items: center; }
                    img { max-width: 100%; height: auto; border-radius: 4px; }
                    h1 { text-align: center; border-bottom: 2px solid #eee; padding-bottom: 1rem; margin-bottom: 2rem; }
                    h2 { margin-top: 0; color: #111; }
                    p { margin: 0.5rem 0; line-height: 1.5; }
                    strong { color: #000; }
                </style>`;
            content += '</head><body>';
            content += '<h1>Storyboard</h1>';
    
            storyboardResults.forEach(scene => {
                content += `
                    <div class="scene-container">
                        <div class="scene-grid">
                            <div>
                                ${scene.image_url ? `<img src="${scene.image_url}" alt="Scene ${scene.scene}" />` : '<div style="display:flex;align-items:center;justify-content:center;height:200px;background:#f0f0f0;border-radius:4px;">Image generating...</div>'}
                            </div>
                            <div>
                                <h2>Scene ${scene.scene}</h2>
                                <p><strong>Visuals:</strong> ${scene.visual_description}</p>
                                <p><strong>Camera:</strong> ${scene.camera_angle}</p>
                                <p><strong>Transition:</strong> ${scene.transition}</p>
                            </div>
                        </div>
                    </div>
                `;
            });
    
            content += '</body></html>';
            printWindow.document.write(content);
            printWindow.document.close();
            setTimeout(() => {
                printWindow.focus();
                printWindow.print();
                printWindow.close();
            }, 500);
        }
    };

    const handleDownloadDoc = () => {
        let htmlContent = `
            <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
            <head><meta charset='utf-8'><title>Storyboard</title></head>
            <body><h1>Storyboard</h1>
        `;
        
        storyboardResults.forEach(scene => {
            htmlContent += `
                <div style="border: 1px solid #ccc; padding: 1rem; margin-bottom: 2rem;">
                    <h2>Scene ${scene.scene}</h2>
                    ${scene.image_url ? `<p><img src="${scene.image_url}" alt="Scene ${scene.scene}" style="max-width: 500px; height: auto;" /></p>` : ''}
                    <p><b>Visuals:</b> ${scene.visual_description}</p>
                    <p><b>Camera:</b> ${scene.camera_angle}</p>
                    <p><b>Transition:</b> ${scene.transition}</p>
                </div>
                <br clear=all style='mso-special-character:line-break;page-break-before:always'>
            `;
        });
    
        htmlContent += '</body></html>';
    
        const blob = new Blob(['\ufeff', htmlContent], {
            type: 'application/msword'
        });
    
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'storyboard.doc';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    return (
        <div className="p-8 space-y-8">
            <div className="text-center">
                <h2 className="text-3xl font-bold text-white">Visual Story & Anime Creator</h2>
                <p className="mt-2 text-base-300">Transform scripts into stunning storyboards or full anime/manga pages.</p>
            </div>

            <div className="max-w-4xl mx-auto space-y-6">
                <div className="flex justify-center p-1 bg-base-800 rounded-lg">
                    <button onClick={() => setMode('storyboard')} className={`px-6 py-2 rounded-md text-sm font-medium transition-colors w-1/2 ${mode === 'storyboard' ? 'bg-brand-primary text-white' : 'text-base-300 hover:bg-base-700'}`}>Visual Storyboard</button>
                    <button onClick={() => setMode('anime')} className={`px-6 py-2 rounded-md text-sm font-medium transition-colors w-1/2 ${mode === 'anime' ? 'bg-brand-primary text-white' : 'text-base-300 hover:bg-base-700'}`}>Anime/Manga Book Creator</button>
                </div>
                
                <div>
                    <label htmlFor="script" className="block text-sm font-medium text-base-300 mb-2">1. Your Script or Story</label>
                    <FileUpload
                        onFileUpload={handleScriptUpload}
                        accept="text/plain,.md,.pdf,.doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        label="Upload Script File (TXT, MD, PDF, DOCX)"
                    />
                     {scriptFile && (
                        <div className="text-center text-sm text-green-400 py-2 my-2 bg-base-800 rounded-md">
                            File ready to process: {scriptFile.name}
                        </div>
                    )}
                    <div className="relative my-4">
                        <div className="absolute inset-0 flex items-center" aria-hidden="true">
                            <div className="w-full border-t border-base-700" />
                        </div>
                        <div className="relative flex justify-center">
                            <span className="bg-base-900 px-2 text-sm text-base-300">OR</span>
                        </div>
                    </div>
                    <textarea
                        id="script"
                        value={script}
                        onChange={(e) => {
                            setScript(e.target.value);
                            if (e.target.value) {
                                setScriptFile(null);
                            }
                        }}
                        placeholder={scriptFile ? `File "${scriptFile.name}" is loaded. Type here to paste a new script instead.` : "Paste your story, script, or concept here..."}
                        className="w-full bg-base-800 border border-base-700 text-white rounded-md p-4 focus:ring-brand-primary focus:border-brand-primary h-48 resize-y"
                    />
                </div>

                {mode === 'storyboard' ? (
                    <div className="bg-base-800 p-4 rounded-lg space-y-4">
                        <h3 className="font-semibold text-white">2. Storyboard Options</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            <div>
                                <label htmlFor="sb-style" className="block text-xs font-medium text-base-300 mb-1">Visual Style</label>
                                <select id="sb-style" value={storyboardStyle} onChange={(e) => setStoryboardStyle(e.target.value as StoryboardStyle)} className="w-full bg-base-900 border border-base-700 text-white rounded-md px-3 py-2 focus:ring-brand-primary focus:border-brand-primary">
                                    <option value="storyboard">Cinematic Storyboard</option>
                                    <option value="comic">Comic Book</option>
                                    <option value="anime">Anime</option>
                                    <option value="manga">Manga (B&W)</option>
                                </select>
                            </div>
                            <div>
                                <label htmlFor="sb-format" className="block text-xs font-medium text-base-300 mb-1">Format</label>
                                <select id="sb-format" value={storyboardFormat} onChange={(e) => setStoryboardFormat(e.target.value as 'portrait' | 'landscape')} className="w-full bg-base-900 border border-base-700 text-white rounded-md px-3 py-2 focus:ring-brand-primary focus:border-brand-primary">
                                    <option value="landscape">Landscape (16:9)</option>
                                    <option value="portrait">Portrait (9:16)</option>
                                </select>
                            </div>
                            <div className="md:col-span-2 lg:col-span-1">
                                <label htmlFor="sb-colors" className="block text-xs font-medium text-base-300 mb-1">Concept Colors</label>
                                <input type="text" id="sb-colors" value={storyboardColors} onChange={e => setStoryboardColors(e.target.value)} className="w-full bg-base-900 border border-base-700 text-white rounded-md px-3 py-2 focus:ring-brand-primary focus:border-brand-primary" />
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="bg-base-800 p-4 rounded-lg space-y-4">
                        <h3 className="font-semibold text-white">2. Anime/Manga Page Options</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label htmlFor="anime-style" className="block text-xs font-medium text-base-300 mb-1">Format</label>
                                 <select id="anime-style" value={animeStyle} onChange={(e) => setAnimeStyle(e.target.value as AnimeStyle)} className="w-full bg-base-900 border border-base-700 text-white rounded-md px-3 py-2 focus:ring-brand-primary focus:border-brand-primary">
                                    <option value="anime_color">Anime (Full Color)</option>
                                    <option value="manga_bw">Manga (Black & White)</option>
                                </select>
                            </div>
                            <div>
                                <label htmlFor="anime-theme" className="block text-xs font-medium text-base-300 mb-1">Theme / Mood</label>
                                <input type="text" id="anime-theme" value={animeTheme} onChange={e => setAnimeTheme(e.target.value)} className="w-full bg-base-900 border border-base-700 text-white rounded-md px-3 py-2 focus:ring-brand-primary focus:border-brand-primary" />
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label htmlFor="anime-chars" className="block text-xs font-medium text-base-300 mb-1">Character Descriptions</label>
                                <textarea id="anime-chars" value={animeCharacters} onChange={e => setAnimeCharacters(e.target.value)} className="w-full bg-base-900 border border-base-700 text-white rounded-md p-2 focus:ring-brand-primary focus:border-brand-primary h-24 resize-y" placeholder="Describe your main characters to ensure visual consistency..."></textarea>
                            </div>
                             <div>
                                <label htmlFor="anime-dialogue" className="block text-xs font-medium text-base-300 mb-1">Dialogue (Optional)</label>
                                <textarea id="anime-dialogue" value={animeDialogue} onChange={e => setAnimeDialogue(e.target.value)} className="w-full bg-base-900 border border-base-700 text-white rounded-md p-2 focus:ring-brand-primary focus:border-brand-primary h-24 resize-y" placeholder="Enter dialogue for the page, e.g., CHARACTER A: 'Look out!'"></textarea>
                            </div>
                        </div>
                    </div>
                )}
                
                <Button onClick={handleGenerate} isLoading={isLoading} disabled={!script.trim() && !scriptFile} className="w-full !mt-6">
                    Generate Visual Story
                </Button>
            </div>

            {error && <p className="text-red-500 text-center">{error}</p>}
            {isLoading && <Spinner message={progressMessage} />}
            
            {mode === 'storyboard' && storyboardResults.length > 0 && (
                <div className="space-y-6">
                    <div className="text-center mb-6">
                        <h3 className="text-2xl font-semibold">Your Visual Storyboard</h3>
                        <div className="mt-4 flex flex-col sm:flex-row justify-center items-center gap-4">
                            <Button onClick={handleDownloadPdf}>Download as PDF</Button>
                            <Button onClick={handleDownloadDoc} className="bg-brand-secondary hover:bg-purple-700">Download as Document</Button>
                            <div className="flex items-center gap-2 bg-base-800 px-3 py-1 rounded-md">
                                <label htmlFor="sb-img-format" className="text-sm text-base-300">Scene Format:</label>
                                <select 
                                    id="sb-img-format" 
                                    value={storyboardImageFormat} 
                                    onChange={e => setStoryboardImageFormat(e.target.value)}
                                    className="bg-base-900 border-base-700 text-white rounded-md p-1 text-sm focus:ring-brand-primary focus:border-brand-primary"
                                >
                                    <option value="jpeg">JPEG</option>
                                    <option value="png">PNG</option>
                                </select>
                            </div>
                        </div>
                    </div>
                    {storyboardResults.map((scene, index) => (
                        <div key={index} className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-base-800 p-4 rounded-lg shadow-lg">
                            <div className="flex items-center justify-center bg-base-900 rounded-md">
                                {scene.image_url ? (
                                    <img src={scene.image_url} alt={`Scene ${scene.scene}`} className="w-full h-auto object-cover rounded-md"/>
                                ) : (
                                    <div className={`w-full ${storyboardFormat === 'landscape' ? 'aspect-video' : 'aspect-[9/16]'} flex items-center justify-center`}>
                                       <Spinner message="Generating..."/>
                                    </div>
                                )}
                            </div>
                            <div className="space-y-3">
                                <h4 className="text-lg font-bold">Scene {scene.scene}</h4>
                                <p><strong className="text-brand-secondary">Visuals:</strong> {scene.visual_description}</p>
                                <p><strong className="text-brand-secondary">Camera:</strong> {scene.camera_angle}</p>
                                <p><strong className="text-brand-secondary">Transition:</strong> {scene.transition}</p>
                                {scene.image_url && <Button onClick={() => handleDownloadScene(scene)} className="mt-2 w-full bg-brand-secondary hover:bg-purple-700">Download Scene</Button>}
                            </div>
                        </div>
                    ))}
                </div>
            )}
            
            {mode === 'anime' && animeResult && (
                <div className="max-w-xl mx-auto bg-base-800 p-6 rounded-lg shadow-lg">
                    <h3 className="text-xl font-semibold mb-4 text-center">Generated Anime/Manga Page</h3>
                    <img src={animeResult} alt="Generated anime/manga page" className="rounded-md w-full shadow-lg" />
                    <p className="text-xs text-base-300 text-center mt-2">
                        {animeDialogue.trim() 
                            ? "Dialogue has been rendered into the speech bubbles."
                            : "Speech bubbles are intentionally left blank for you to add dialogue."}
                    </p>
                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                         <select 
                            value={animeDownloadFormat}
                            onChange={(e) => setAnimeDownloadFormat(e.target.value)}
                            className="sm:col-span-1 w-full bg-base-900 border border-base-700 text-white rounded-md px-3 py-2 focus:ring-brand-primary focus:border-brand-primary h-full"
                        >
                            <option value="png">PNG</option>
                            <option value="jpeg">JPEG</option>
                            <option value="pdf">PDF</option>
                        </select>
                        <Button onClick={handleDownloadAnimePage} className="sm:col-span-2 w-full bg-brand-secondary hover:bg-purple-700">
                           Download Page
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default VisualStoryboardAnimeCreator;
