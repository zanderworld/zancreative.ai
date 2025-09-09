

import React, { useState } from 'react';
import FileUpload from '../ui/FileUpload';
import Button from '../ui/Button';
import Spinner from '../ui/Spinner';
import * as geminiService from '../../services/geminiService';

const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = error => reject(error);
    });
};

const RealTimeImageGen: React.FC = () => {
    const [prompt, setPrompt] = useState('');
    const [style, setStyle] = useState('photorealistic');
    const [referenceFile, setReferenceFile] = useState<File | null>(null);
    const [assetFile, setAssetFile] = useState<File | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [generatedImage, setGeneratedImage] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [outputFormat, setOutputFormat] = useState('jpeg');

    const handleSubmit = async () => {
        if (!prompt.trim()) {
            setError('Please enter a prompt.');
            return;
        }

        setError(null);
        setIsLoading(true);
        setGeneratedImage(null);

        try {
            let referenceData: { data: string; mimeType: string } | undefined = undefined;
            if (referenceFile) {
                const refBase64 = await fileToBase64(referenceFile);
                referenceData = { data: refBase64, mimeType: referenceFile.type };
            }

            let assetData: { data: string; mimeType: string } | undefined = undefined;
            if (assetFile) {
                const assetBase64 = await fileToBase64(assetFile);
                assetData = { data: assetBase64, mimeType: assetFile.type };
            }

            const imageUrl = await geminiService.generateImageWithStyle(prompt, style, referenceData, assetData);
            setGeneratedImage(imageUrl);
        } catch (err) {
            console.error(err);
            setError('An error occurred while generating the image. Please try again.');
        } finally {
            setIsLoading(false);
        }
    };
    
    const handleDownload = () => {
        if (!generatedImage) return;

        const fileName = `generated-image.${outputFormat}`;
        const link = document.createElement('a');
        
        const triggerDownload = (href: string) => {
            link.href = href;
            link.download = fileName;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        };

        if (outputFormat === 'jpeg' && generatedImage.startsWith('data:image/jpeg')) {
            triggerDownload(generatedImage);
            return;
        }
        if (outputFormat === 'png' && generatedImage.startsWith('data:image/png')) {
            triggerDownload(generatedImage);
            return;
        }

        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
            if (outputFormat === 'jpeg' || outputFormat === 'png') {
                const canvas = document.createElement('canvas');
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext('2d');
                if (ctx) {
                    if (outputFormat === 'jpeg') {
                        ctx.fillStyle = '#FFFFFF';
                        ctx.fillRect(0, 0, canvas.width, canvas.height);
                    }
                    ctx.drawImage(img, 0, 0);
                    triggerDownload(canvas.toDataURL(`image/${outputFormat}`));
                }
            } else if (outputFormat === 'svg') {
                const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" width="${img.width}" height="${img.height}">
                    <image href="${generatedImage}" width="${img.width}" height="${img.height}" />
                </svg>`;
                const blob = new Blob([svgContent], { type: 'image/svg+xml' });
                const url = URL.createObjectURL(blob);
                triggerDownload(url);
                URL.revokeObjectURL(url);
            } else if (outputFormat === 'pdf') {
                const printWindow = window.open('', '_blank');
                if (printWindow) {
                    printWindow.document.write(`
                        <html><head><title>${fileName}</title>
                        <style>@page { size: auto; margin: 0; } body { margin: 0; } img { width: 100%; height: auto; display: block; }</style>
                        </head><body><img src="${generatedImage}" /></body></html>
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
        img.src = generatedImage;
    };


    return (
        <div className="p-8 space-y-8">
            <div className="text-center">
                <h2 className="text-3xl font-bold text-white">Real-Time Image Generation</h2>
                <p className="mt-2 text-base-300">Create stunning visuals from text, styles, and reference images.</p>
            </div>
            
            <div className="max-w-3xl mx-auto space-y-4">
                <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="e.g., A futuristic robot holding a red skateboard"
                    className="w-full bg-base-800 border border-base-700 text-white rounded-md p-4 focus:ring-brand-primary focus:border-brand-primary h-28 resize-none"
                />
                
                <label htmlFor="style-select" className="block text-sm font-medium text-base-300">Select Style</label>
                <select 
                    id="style-select"
                    value={style} 
                    onChange={(e) => setStyle(e.target.value)}
                    className="w-full bg-base-800 border border-base-700 text-white rounded-md px-4 py-3 focus:ring-brand-primary focus:border-brand-primary"
                >
                    <option value="photorealistic">Photorealistic</option>
                    <option value="cinematic">Cinematic</option>
                    <option value="anime">Anime</option>
                    <option value="illustration">Illustration</option>
                    <option value="branding_mockup">Branding Mockup</option>
                </select>
                
                <FileUpload onFileUpload={setReferenceFile} accept="image/*" label="Upload Reference for Style (Optional)" />

                <FileUpload onFileUpload={setAssetFile} accept="image/*" label="Upload Image/Logo to Incorporate (Optional)" />

                <Button onClick={handleSubmit} isLoading={isLoading} disabled={!prompt.trim()} className="w-full">
                    Generate Image
                </Button>
            </div>
            
            {error && <p className="text-red-500 text-center">{error}</p>}
            
            {isLoading && <Spinner message="Generating your image..." />}
            
            {generatedImage && (
                <div className="max-w-xl mx-auto bg-base-800 p-6 rounded-lg shadow-lg">
                    <h3 className="text-xl font-semibold mb-4">Generated Image</h3>
                    <img src={generatedImage} alt="Generated result" className="rounded-md w-full" />
                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                         <select 
                            value={outputFormat}
                            onChange={(e) => setOutputFormat(e.target.value)}
                            className="sm:col-span-1 w-full bg-base-900 border border-base-700 text-white rounded-md px-3 py-2 focus:ring-brand-primary focus:border-brand-primary h-full"
                        >
                            <option value="jpeg">JPEG</option>
                            <option value="png">PNG</option>
                            <option value="svg">SVG</option>
                            <option value="pdf">PDF</option>
                        </select>
                        <Button onClick={handleDownload} className="sm:col-span-2 w-full bg-brand-secondary hover:bg-purple-700">
                           Download Image
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default RealTimeImageGen;
