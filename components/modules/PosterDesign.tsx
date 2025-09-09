

import React, { useState, useEffect } from 'react';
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

const PosterDesign: React.FC = () => {
    const [mode, setMode] = useState<'create' | 'edit'>('create');

    // --- Create Mode State ---
    const [prompt, setPrompt] = useState('');
    const [templateStyle, setTemplateStyle] = useState('');
    const [layout, setLayout] = useState('portrait');
    const [customWidth, setCustomWidth] = useState('');
    const [customHeight, setCustomHeight] = useState('');
    const [unit, setUnit] = useState('px');
    const [referenceFile, setReferenceFile] = useState<File | null>(null);
    const [brandAssetFiles, setBrandAssetFiles] = useState<File[]>([]);
    
    // --- Common State ---
    const [outputFormat, setOutputFormat] = useState('jpeg');
    const [isLoading, setIsLoading] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState('');
    const [displayImageUrl, setDisplayImageUrl] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [editPrompt, setEditPrompt] = useState('');

    useEffect(() => {
        // Reset state when switching modes to avoid carrying over data
        if (displayImageUrl && displayImageUrl.startsWith('blob:')) {
            URL.revokeObjectURL(displayImageUrl);
        }
        setDisplayImageUrl(null);
        setError(null);
        setEditPrompt('');
        setIsLoading(false);
        setLoadingMessage('');
        // Reset create-specific fields
        setPrompt('');
        setTemplateStyle('');
        setLayout('portrait');
        setReferenceFile(null);
        setBrandAssetFiles([]);
    }, [mode]);

    const handleBrandAssetUpload = (file: File) => {
        if (brandAssetFiles.length < 5) {
            setBrandAssetFiles(prev => [...prev, file]);
        } else {
            setError("You can upload a maximum of 5 assets.");
        }
    };

    const removeBrandAsset = (index: number) => {
        setBrandAssetFiles(prev => prev.filter((_, i) => i !== index));
    };

    const handleSubmit = async () => {
        if (!prompt.trim()) {
            setError('Please enter the content for your poster.');
            return;
        }
         if (layout === 'custom' && (!customWidth || !customHeight || +customWidth <= 0 || +customHeight <= 0)) {
            setError('Please enter valid, positive numbers for custom width and height.');
            return;
        }

        setError(null);
        setIsLoading(true);
        setLoadingMessage('Designing your poster... this may take a moment.');
        setDisplayImageUrl(null);

        try {
            let referenceData: { data: string; mimeType: string } | undefined = undefined;
            if (referenceFile) {
                const refBase64 = await fileToBase64(referenceFile);
                referenceData = { data: refBase64, mimeType: referenceFile.type };
            }

            const brandAssetData: { data: string; mimeType: string }[] = await Promise.all(
                brandAssetFiles.map(async (file) => {
                    const assetBase64 = await fileToBase64(file);
                    return { data: assetBase64, mimeType: file.type };
                })
            );
            
            const layoutString = layout === 'custom'
                ? `custom:${customWidth}x${customHeight}${unit}`
                : layout;
            
            const imageUrl = await geminiService.generatePoster(prompt, layoutString, templateStyle, referenceData, brandAssetData);
            setDisplayImageUrl(imageUrl);

        } catch (err) {
            console.error(err);
            setError('An error occurred while generating the poster. Please try again.');
        } finally {
            setIsLoading(false);
            setLoadingMessage('');
        }
    };
    
    const handleApplyEdit = async () => {
        if (!editPrompt.trim() || !displayImageUrl) {
            return;
        }
    
        setIsLoading(true);
        setLoadingMessage('Applying edits...');
        setError(null);
    
        try {
            let base64Data: string;
            let mimeType: string;

            if (displayImageUrl.startsWith('data:')) {
                mimeType = displayImageUrl.match(/data:(.*);base64,/)?.[1] ?? 'image/png';
                base64Data = displayImageUrl.split(',')[1];
            } else { // It's an object URL from the initial file upload
                const response = await fetch(displayImageUrl);
                const blob = await response.blob();
                mimeType = blob.type;
                base64Data = await new Promise<string>((resolve, reject) => {
                    const reader = new FileReader();
                    reader.readAsDataURL(blob);
                    reader.onload = () => resolve((reader.result as string).split(',')[1]);
                    reader.onerror = error => reject(error);
                });
            }
            
            const sourceData = { data: base64Data, mimeType };
    
            const result = await geminiService.editImage(editPrompt, sourceData);

            // Revoke old object URL if it exists to prevent memory leaks
            if (displayImageUrl.startsWith('blob:')) {
                URL.revokeObjectURL(displayImageUrl);
            }

            setDisplayImageUrl(result.imageUrl);
            setEditPrompt('');
    
        } catch (err) {
            console.error("Error applying edit:", err);
            setError("Sorry, an error occurred while applying the edits. Please try a different command.");
        } finally {
            setIsLoading(false);
            setLoadingMessage('');
        }
    };

    const getDownloadFileName = () => {
        if (mode === 'create') {
            const cleanPrompt = prompt.substring(0, 20).replace(/\s+/g, '_') || 'poster';
            return `${cleanPrompt}.${outputFormat}`;
        }
        return `edited_poster.${outputFormat}`;
    };

    const handleDownload = () => {
        if (!displayImageUrl) return;

        const fileName = getDownloadFileName();
        const link = document.createElement('a');

        if ((outputFormat === 'jpeg' || outputFormat === 'png') && displayImageUrl.startsWith('data:')) {
            link.href = displayImageUrl;
            link.download = fileName;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } else {
             const img = new Image();
             img.crossOrigin = "anonymous";
             img.onload = () => {
                if (outputFormat === 'svg') {
                    const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" width="${img.width}" height="${img.height}">
                        <image href="${displayImageUrl}" width="${img.width}" height="${img.height}" />
                    </svg>`;
                    const blob = new Blob([svgContent], { type: 'image/svg+xml' });
                    const url = URL.createObjectURL(blob);
                    link.href = url;
                    link.download = fileName;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    URL.revokeObjectURL(url);
                } else if (outputFormat === 'pdf') {
                    const printWindow = window.open('', '_blank');
                    if (printWindow) {
                        printWindow.document.write(`
                            <html><head><title>${fileName}</title>
                            <style>@page { size: auto; margin: 0; } body { margin: 0; } img { width: 100%; height: auto; display: block; }</style>
                            </head><body><img src="${displayImageUrl}" /></body></html>
                        `);
                        printWindow.document.close();
                        printWindow.focus();
                        setTimeout(() => {
                            printWindow.print();
                            printWindow.close();
                        }, 500);
                    }
                } else { // Handle PNG/JPEG conversion from blob/object URL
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
                        link.href = canvas.toDataURL(`image/${outputFormat}`);
                        link.download = fileName;
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                    }
                }
             };
             img.src = displayImageUrl;
        }
    };

    return (
        <div className="p-8 space-y-8">
            <div className="text-center">
                <h2 className="text-3xl font-bold text-white">Poster Design & Customization</h2>
                <p className="mt-2 text-base-300">Generate a poster from scratch or upload your own to edit with AI.</p>
            </div>

            <div className="flex justify-center p-1 bg-base-800 rounded-lg max-w-md mx-auto">
                <button 
                    onClick={() => setMode('create')} 
                    className={`px-6 py-2 rounded-md text-sm font-medium transition-colors w-1/2 ${mode === 'create' ? 'bg-brand-primary text-white' : 'text-base-300 hover:bg-base-700'}`}
                >
                    Create New Poster
                </button>
                <button 
                    onClick={() => setMode('edit')} 
                    className={`px-6 py-2 rounded-md text-sm font-medium transition-colors w-1/2 ${mode === 'edit' ? 'bg-brand-primary text-white' : 'text-base-300 hover:bg-base-700'}`}
                >
                    Edit My Poster
                </button>
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-6xl mx-auto">
                {/* Left side: Controls */}
                <div className="space-y-6">
                    {mode === 'create' ? (
                        <>
                            <div>
                                <label htmlFor="prompt" className="block text-sm font-medium text-base-300 mb-2">1. Poster Content (Text, details, etc.)</label>
                                <textarea
                                    id="prompt"
                                    value={prompt}
                                    onChange={(e) => setPrompt(e.target.value)}
                                    placeholder="e.g., Headline: Cosmic Brews Grand Opening. Body: Join us on July 4th for free samples. Location: 123 Starship Lane."
                                    className="w-full bg-base-800 border border-base-700 text-white rounded-md p-4 focus:ring-brand-primary focus:border-brand-primary h-36 resize-y"
                                />
                            </div>

                            <div>
                                <label htmlFor="template" className="block text-sm font-medium text-base-300 mb-2">2. Describe Template Style (Optional)</label>
                                <textarea
                                    id="template"
                                    value={templateStyle}
                                    onChange={(e) => setTemplateStyle(e.target.value)}
                                    placeholder="e.g., A clean, minimalist template with a single large image and bold sans-serif font. Use a blue and gold color scheme."
                                    className="w-full bg-base-800 border border-base-700 text-white rounded-md p-4 focus:ring-brand-primary focus:border-brand-primary h-28 resize-y"
                                />
                            </div>
                            
                            <div className="space-y-2">
                                <label className="block text-sm font-medium text-base-300">3. Layout & Dimensions</label>
                                <div className="bg-base-900 border border-base-700 rounded-lg p-4 space-y-4">
                                     <label htmlFor="layout-select" className="block text-xs font-medium text-base-300 mb-1">Preset Layout</label>
                                    <select
                                        id="layout-select"
                                        value={layout}
                                        onChange={(e) => setLayout(e.target.value)}
                                        className="w-full bg-base-800 border border-base-700 text-white rounded-md px-3 py-2 text-sm focus:ring-brand-primary focus:border-brand-primary"
                                    >
                                        <option value="portrait">Portrait</option>
                                        <option value="landscape">Landscape</option>
                                        <option value="square">Square</option>
                                        <option value="a2">A2 Poster</option>
                                        <option value="custom">Custom Dimensions</option>
                                    </select>
                                    
                                    {layout === 'custom' && (
                                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 pt-4 border-t border-base-700/50">
                                            <div>
                                                <label htmlFor="custom-width" className="block text-xs font-medium text-base-300 mb-1">Width</label>
                                                <input type="number" id="custom-width" value={customWidth} onChange={e => setCustomWidth(e.target.value)} className="w-full bg-base-800 border border-base-700 text-white rounded-md px-3 py-2 text-sm" placeholder="1080" min="1" />
                                            </div>
                                            <div>
                                                <label htmlFor="custom-height" className="block text-xs font-medium text-base-300 mb-1">Height</label>
                                                <input type="number" id="custom-height" value={customHeight} onChange={e => setCustomHeight(e.target.value)} className="w-full bg-base-800 border border-base-700 text-white rounded-md px-3 py-2 text-sm" placeholder="1920" min="1" />
                                            </div>
                                            <div className="col-span-2 md:col-span-1">
                                                <label htmlFor="unit-select" className="block text-xs font-medium text-base-300 mb-1">Unit</label>
                                                <select id="unit-select" value={unit} onChange={e => setUnit(e.target.value)} className="w-full bg-base-800 border border-base-700 text-white rounded-md px-3 py-2 text-sm">
                                                    <option value="px">Pixels (px)</option>
                                                    <option value="in">Inches (in)</option>
                                                    <option value="cm">Centimeters (cm)</option>
                                                </select>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div>
                                <h3 className="text-sm font-medium text-base-300 mb-2">4. Upload Assets (Optional)</h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                   <FileUpload onFileUpload={setReferenceFile} accept="image/*" label="Upload Style Reference" />
                                   <div>
                                        <FileUpload onFileUpload={handleBrandAssetUpload} accept="image/*" label="Upload Images & Logos" />
                                        {brandAssetFiles.length > 0 && (
                                            <div className="mt-2 space-y-2 max-h-32 overflow-y-auto pr-2">
                                                <h4 className="text-xs font-medium text-base-300">Uploaded Assets ({brandAssetFiles.length}/5):</h4>
                                                {brandAssetFiles.map((file, index) => (
                                                    <div key={`${file.name}-${index}`} className="flex items-center justify-between bg-base-900 p-2 rounded-md text-sm">
                                                        <p className="text-base-100 truncate flex-1 mr-2" title={file.name}>{file.name}</p>
                                                        <button onClick={() => removeBrandAsset(index)} className="text-red-500 hover:text-red-400 flex-shrink-0" aria-label={`Remove ${file.name}`}>
                                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                                            </svg>
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                            
                            <Button onClick={handleSubmit} isLoading={isLoading} disabled={!prompt.trim()} className="w-full !mt-8">
                                Generate Poster
                            </Button>
                        </>
                    ) : (
                         <>
                            <FileUpload 
                                onFileUpload={(file) => {
                                    if (displayImageUrl && displayImageUrl.startsWith('blob:')) {
                                        URL.revokeObjectURL(displayImageUrl);
                                    }
                                    setDisplayImageUrl(URL.createObjectURL(file));
                                    setError(null);
                                }} 
                                accept="image/*" 
                                label="Upload Your Poster to Edit" 
                            />
                            <p className="text-xs text-base-600 px-1">Upload a poster you've already made, and then use the "Refine Your Poster" panel on the right to make changes with simple text commands.</p>
                        </>
                    )}
                    {error && <p className="text-red-500 text-center pt-2">{error}</p>}
                </div>

                {/* Right side: Output */}
                <div className="flex items-start justify-center bg-base-800 rounded-lg min-h-[400px] p-4">
                    {isLoading && <Spinner message={loadingMessage} />}
                    {!isLoading && !displayImageUrl && (
                         <div className="text-center text-base-600 self-center">
                             <svg xmlns="http://www.w3.org/2000/svg" className="mx-auto h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                             <p className="mt-2">{mode === 'create' ? 'Your generated poster will appear here.' : 'Upload a poster to start editing.'}</p>
                         </div>
                    )}
                    {displayImageUrl && (
                        <div className="w-full space-y-4">
                             <div className="relative">
                                <img src={displayImageUrl} alt="Poster" className={`rounded-md w-full shadow-lg transition-opacity duration-300 ${isLoading ? 'opacity-50' : 'opacity-100'}`} />
                            </div>
                            
                            <div className="bg-base-900 p-4 rounded-lg border border-base-700">
                                <h4 className="text-md font-semibold mb-2">Refine Your Poster</h4>
                                <p className="text-xs text-base-300 mb-2">Describe changes you want. e.g., "Remove all text", "Change the headline font to be more playful", "Make the background darker".</p>
                                <textarea
                                    value={editPrompt}
                                    onChange={(e) => setEditPrompt(e.target.value)}
                                    placeholder="Enter your edit command..."
                                    className="w-full bg-base-800 border border-base-700 text-white rounded-md p-2 focus:ring-brand-primary focus:border-brand-primary h-20 resize-y"
                                    disabled={isLoading}
                                />
                                <Button onClick={handleApplyEdit} isLoading={isLoading} disabled={!editPrompt.trim()} className="w-full mt-2">
                                    Apply Edit
                                </Button>
                            </div>
                    
                            <div className="bg-base-900 p-4 rounded-lg border border-base-700">
                                <h4 className="text-md font-semibold mb-2">Download Your Poster</h4>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label htmlFor="format-select" className="block text-xs font-medium text-base-300 mb-1">Download Format</label>
                                        <select
                                            id="format-select"
                                            value={outputFormat}
                                            onChange={(e) => setOutputFormat(e.target.value)}
                                            className="w-full bg-base-800 border border-base-700 text-white rounded-md px-3 py-2 text-sm focus:ring-brand-primary focus:border-brand-primary"
                                        >
                                            <option value="jpeg">JPEG (for Web)</option>
                                            <option value="png">PNG (with Transparency)</option>
                                            <option value="svg">SVG (Vector for Illustrator)</option>
                                            <option value="pdf">PDF (for Print & Photoshop)</option>
                                        </select>
                                    </div>
                                    <Button onClick={handleDownload} className="w-full self-end bg-brand-secondary hover:bg-purple-700">
                                        Download Poster
                                    </Button>
                                </div>
                                <p className="text-xs text-base-600 px-1 mt-2">SVG and PDF are vector-friendly formats that embed the poster for easy import into Illustrator or Photoshop.</p>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default PosterDesign;