

import React, { useState } from 'react';
import Button from '../ui/Button';
import Spinner from '../ui/Spinner';
import * as geminiService from '../../services/geminiService';
import { StoryboardScene } from '../../types';
import FileUpload from '../ui/FileUpload';

const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = error => reject(error);
    });
};

const StoryboardCreator: React.FC = () => {
    const [script, setScript] = useState('');
    const [scriptFile, setScriptFile] = useState<File | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [scenes, setScenes] = useState<StoryboardScene[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [progressMessage, setProgressMessage] = useState('');

    const handleScriptUpload = (file: File) => {
        const fileType = file.type;
        const fileName = file.name.toLowerCase();

        if (fileType.startsWith('text/')) {
            const reader = new FileReader();
            reader.onload = (e) => {
                const text = e.target?.result as string;
                if (text) {
                    setScript(text);
                    setScriptFile(null);
                }
            };
            reader.onerror = () => {
                setError('Failed to read the script file.');
            };
            reader.readAsText(file);
        } else if (fileType === 'application/pdf' || fileName.endsWith('.doc') || fileName.endsWith('.docx')) {
            setScript('');
            setScriptFile(file);
        } else {
             setError('Unsupported file type. Please upload TXT, MD, PDF, DOC, or DOCX.');
        }
    };

    const handleSubmit = async () => {
        if (!script.trim() && !scriptFile) {
            setError('Please enter a script or upload a file.');
            return;
        }
        setError(null);
        setIsLoading(true);
        setScenes([]);
        
        try {
            let scriptData: string | { data: string; mimeType: string };
            if (scriptFile) {
                setProgressMessage('Processing script file...');
                const fileBase64Data = await fileToBase64(scriptFile);
                scriptData = { data: fileBase64Data, mimeType: scriptFile.type };
            } else {
                scriptData = script;
            }

            setProgressMessage('Analyzing script and generating scene descriptions...');
            const textScenes = await geminiService.generateStoryboardFromScript(scriptData);
            setScenes(textScenes);

            for (let i = 0; i < textScenes.length; i++) {
                setProgressMessage(`Generating image for scene ${i + 1} of ${textScenes.length}...`);
                const imageUrl = await geminiService.generateImageForScene(textScenes[i].visual_description);
                setScenes(prevScenes => {
                    const newScenes = [...prevScenes];
                    newScenes[i].image_url = imageUrl;
                    return newScenes;
                });
            }
        } catch (err) {
            console.error(err);
            setError('An error occurred while creating the storyboard. Please check your script and try again.');
        } finally {
            setIsLoading(false);
            setProgressMessage('');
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
    
            scenes.forEach(scene => {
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
        
        scenes.forEach(scene => {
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
                <h2 className="text-3xl font-bold text-white">Storyboard Creator</h2>
                <p className="mt-2 text-base-300">Turn your script into a visual storyboard with AI-generated images.</p>
            </div>
            
            <div className="max-w-3xl mx-auto space-y-4">
                <FileUpload 
                    onFileUpload={handleScriptUpload}
                    accept="text/plain,.md,.pdf,.doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" 
                    label="Upload Script File (TXT, MD, PDF, DOCX)" 
                />
                
                {scriptFile && (
                    <div className="text-center text-sm text-green-400 py-2 bg-base-800 rounded-md">
                        File ready to process: {scriptFile.name}
                    </div>
                )}


                <div className="relative">
                    <div className="absolute inset-0 flex items-center" aria-hidden="true">
                        <div className="w-full border-t border-base-700" />
                    </div>
                    <div className="relative flex justify-center">
                        <span className="bg-base-900 px-2 text-sm text-base-300">OR</span>
                    </div>
                </div>

                <textarea
                    value={script}
                    onChange={(e) => {
                        setScript(e.target.value);
                        if (e.target.value) {
                            setScriptFile(null);
                        }
                    }}
                    placeholder={scriptFile ? `File "${scriptFile.name}" is loaded. Type here to paste a new script instead.` : "Paste your script or concept here..."}
                    className="w-full bg-base-800 border border-base-700 text-white rounded-md p-4 focus:ring-brand-primary focus:border-brand-primary h-60 resize-y"
                />
                <Button onClick={handleSubmit} isLoading={isLoading} disabled={!script.trim() && !scriptFile} className="w-full">
                    Create Storyboard
                </Button>
            </div>
            
            {error && <p className="text-red-500 text-center">{error}</p>}
            
            {isLoading && <Spinner message={progressMessage} />}
            
            {scenes.length > 0 && (
                <div className="space-y-6">
                    <div className="text-center mb-6">
                        <h3 className="text-2xl font-semibold">Your Storyboard</h3>
                        <div className="mt-4 flex flex-col sm:flex-row justify-center gap-4">
                            <Button onClick={handleDownloadPdf}>Download as PDF</Button>
                            <Button onClick={handleDownloadDoc} className="bg-brand-secondary hover:bg-purple-700">Download as Document</Button>
                        </div>
                    </div>
                    {scenes.map((scene, index) => (
                        <div key={index} className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-base-800 p-4 rounded-lg shadow-lg">
                            <div className="flex items-center justify-center bg-base-900 rounded-md">
                                {scene.image_url ? (
                                    <img src={scene.image_url} alt={`Scene ${scene.scene}`} className="w-full h-auto object-cover rounded-md"/>
                                ) : (
                                    <div className="w-full aspect-video flex items-center justify-center">
                                       <Spinner message="Generating..."/>
                                    </div>
                                )}
                            </div>
                            <div className="space-y-3">
                                <h4 className="text-lg font-bold">Scene {scene.scene}</h4>
                                <p><strong className="text-brand-secondary">Visuals:</strong> {scene.visual_description}</p>
                                <p><strong className="text-brand-secondary">Camera:</strong> {scene.camera_angle}</p>
                                <p><strong className="text-brand-secondary">Transition:</strong> {scene.transition}</p>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default StoryboardCreator;