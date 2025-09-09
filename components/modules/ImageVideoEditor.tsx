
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

const DownloadController: React.FC<{ imageUrl: string, originalName: string }> = ({ imageUrl, originalName }) => {
    const [format, setFormat] = useState('png');

    const handleDownload = () => {
        if (!imageUrl) return;

        const baseName = originalName.split('.').slice(0, -1).join('.') || originalName;
        const fileName = `processed-${baseName}.${format}`;
        const link = document.createElement('a');

        const triggerDownload = (href: string) => {
            link.href = href;
            link.download = fileName;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        };

        if (format === 'png' && imageUrl.startsWith('data:image/png')) {
            triggerDownload(imageUrl);
            return;
        }
        if (format === 'jpeg' && imageUrl.startsWith('data:image/jpeg')) {
            triggerDownload(imageUrl);
            return;
        }

        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
            if (format === 'jpeg' || format === 'png') {
                const canvas = document.createElement('canvas');
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext('2d');
                if (ctx) {
                    if (format === 'jpeg') {
                        ctx.fillStyle = '#FFFFFF';
                        ctx.fillRect(0, 0, canvas.width, canvas.height);
                    }
                    ctx.drawImage(img, 0, 0);
                    triggerDownload(canvas.toDataURL(`image/${format}`));
                }
            } else if (format === 'svg') {
                const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" width="${img.width}" height="${img.height}">
                    <image href="${imageUrl}" width="${img.width}" height="${img.height}" />
                </svg>`;
                const blob = new Blob([svgContent], { type: 'image/svg+xml' });
                const url = URL.createObjectURL(blob);
                triggerDownload(url);
                URL.revokeObjectURL(url);
            } else if (format === 'pdf') {
                const printWindow = window.open('', '_blank');
                if (printWindow) {
                    printWindow.document.write(`
                        <html><head><title>${fileName}</title>
                        <style>@page { size: auto; margin: 0; } body { margin: 0; } img { width: 100%; height: auto; display: block; }</style>
                        </head><body><img src="${imageUrl}" /></body></html>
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
        img.src = imageUrl;
    };

    return (
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="sm:col-span-1 w-full bg-base-900 border border-base-700 text-white rounded-md px-3 py-2 focus:ring-brand-primary focus:border-brand-primary h-full"
            >
                <option value="png">PNG</option>
                <option value="jpeg">JPEG</option>
                <option value="svg">SVG</option>
                <option value="pdf">PDF</option>
            </select>
            <Button onClick={handleDownload} className="sm:col-span-2 w-full bg-brand-secondary hover:bg-purple-700">
                Download
            </Button>
        </div>
    );
};

const ImageVideoEditor: React.FC = () => {
    const [sourceFiles, setSourceFiles] = useState<File[]>([]);
    const [referenceFile, setReferenceFile] = useState<File | null>(null);
    const [enhanceToHD, setEnhanceToHD] = useState(false);
    const [customCommand, setCustomCommand] = useState('Perform automatic color correction, grading, and enhancement on this image to make it look professionally balanced and vibrant. Sharpen details slightly.');
    const [selectedLut, setSelectedLut] = useState('none');
    const [addWatermark, setAddWatermark] = useState(false);
    const [watermarkText, setWatermarkText] = useState('');
    const [watermarkLogo, setWatermarkLogo] = useState<File | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [results, setResults] = useState<{ imageUrl: string; explanation: string, originalName: string }[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [progressMessage, setProgressMessage] = useState('');

    const handleSourceFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            const newFiles = Array.from(e.target.files);
            if (sourceFiles.length + newFiles.length > 10) {
                setError('You can upload a maximum of 10 images at a time.');
                return;
            }
            setSourceFiles(prev => [...prev, ...newFiles]);
        }
    };
    
    const removeSourceFile = (index: number) => {
        setSourceFiles(prev => prev.filter((_, i) => i !== index));
    };

    const handleSubmit = async () => {
        if (sourceFiles.length === 0) {
            setError('Please upload at least one source image.');
            return;
        }

        setError(null);
        setIsLoading(true);
        setResults([]);
        
        try {
            let referenceData: { data: string; mimeType: string } | undefined = undefined;
            if (referenceFile) {
                const refBase64 = await fileToBase64(referenceFile);
                referenceData = { data: refBase64, mimeType: referenceFile.type };
            }

            let watermarkLogoData: { data: string; mimeType: string } | undefined = undefined;
            if (addWatermark && watermarkLogo) {
                const logoBase64 = await fileToBase64(watermarkLogo);
                watermarkLogoData = { data: logoBase64, mimeType: watermarkLogo.type };
            }

            for (let i = 0; i < sourceFiles.length; i++) {
                const file = sourceFiles[i];
                setProgressMessage(`Processing image ${i + 1} of ${sourceFiles.length}: "${file.name}"`);
                
                const sourceBase64 = await fileToBase64(file);
                const sourceData = { data: sourceBase64, mimeType: file.type };
                
                let prompt = customCommand;

                if (enhanceToHD) {
                    const hdPrompt = "Upscale the following image to high-definition. Enhance all details, sharpen edges, and restore any blurry or pixelated areas, including making any text on the image crisp and readable. Perform this as a technical restoration, preserving the original content and style.";
                    prompt = `${hdPrompt}\n\nAdditionally, apply the following edits: ${prompt}`;
                }

                if (referenceFile) {
                    prompt += ' Use the second image provided as a style and color reference.';
                }

                if (selectedLut !== 'none') {
                    const lutPrompts: { [key: string]: string } = {
                        // Cinematic
                        'cinematic_lut_teal_orange': 'Apply a cinematic LUT with a teal and orange color grade, popular in modern blockbuster films, with deep shadows and highlighted skin tones.',
                        'cinematic_lut_vintage': 'Apply a vintage film LUT. It should have faded colors, high grain, and a warm, nostalgic feel reminiscent of old movies.',
                        'cinematic_lut_noir': 'Convert this image to black and white and apply a high-contrast noir LUT. Emphasize deep blacks, bright whites, and dramatic shadows.',
                        'cinematic_lut_cyberpunk': 'Apply a cyberpunk neon LUT. It should have vibrant magenta and cyan tones, glowing highlights, and a futuristic, dystopian feel.',
                        'cinematic_lut_pastel': 'Apply a soft, pastel dream LUT. It should feature muted, gentle colors, low contrast, and a bright, airy aesthetic.',
                        
                        // Studio & Commercial
                        'studio_product': 'Enhance this image for a commercial product shot. It should be sharp, clean, with vibrant but true-to-life colors and a neutral background.',
                        'studio_fashion': 'Apply a high-fashion color grade. It should look warm, sophisticated, with rich tones and soft, flattering light on the subject.',
                        'studio_food': 'Make this food photograph look delicious and appealing. Boost saturation and contrast to make the colors pop, and add a warm, inviting glow.',
                        'studio_portrait': 'Apply a moody and dramatic portrait lighting effect. Emphasize shadows and highlights to create depth and emotion, with a desaturated color palette.',
                        'studio_real_estate': 'Apply a bright and airy color grade suitable for real estate photography. Enhance whites, lighten shadows, and make the space feel inviting and clean.',
                        'studio_corporate': 'Apply a clean and professional corporate color grade. It should feature cool blues, crisp whites, and a modern, trustworthy feel.',

                        // Film Emulation
                        'film_kodachrome': 'Emulate the look of Kodachrome 64 film. The image should have rich, saturated colors, high contrast, and a distinctive, slightly warm color palette.',
                        'film_portra': 'Emulate the look of Kodak Portra 400 film. This should result in beautifully rendered, warm skin tones, fine grain, and slightly muted colors.',
                        'film_cinestill': 'Emulate the look of CineStill 800T film. This is a tungsten-balanced film, so apply a cool, cinematic tone with characteristic red halation around bright light sources.',
                        'film_fuji': 'Emulate the look of Fuji Velvia film. This is known for vivid, highly saturated colors, especially in greens and blues, making it ideal for landscapes.',
                        'film_bleach_bypass': 'Apply a bleach bypass effect. This should result in a high-contrast, desaturated image with a gritty, metallic look.',

                        // Artistic & Creative
                        'artistic_duotone': 'Apply a striking orange and teal duotone effect. Map the shadows to a deep teal and the highlights to a vibrant orange.',
                        'artistic_infrared': 'Apply a faux infrared effect. Render green foliage as white or light pink, and skies as deep, dark blue or black for a surreal look.',
                        'artistic_cross_process': 'Apply a cross-processing effect. This should create shifted, unnatural colors, high contrast, and a gritty, experimental feel.',
                        'artistic_sepia': 'Apply a warm, classic sepia tone to the image. It should feel aged and nostalgic, with a monochromatic brown tint.',

                        // Utility & Correction
                        'util_day_to_night': 'Apply a day-for-night effect. Convert the image to look like it was shot at night by adding cool blue tones, deepening shadows, and enhancing highlights.',
                        'util_golden_hour': 'Apply a golden hour glow effect. This should infuse the image with warm, soft, low-angle light, long shadows, and a magical, golden hue.',
                        'util_underwater': 'Perform color correction for an underwater photo. Reduce the overwhelming blue/green cast and restore natural red and yellow tones.',
                    };
                    prompt += ` ${lutPrompts[selectedLut]}`;
                }

                if (addWatermark) {
                    if (watermarkLogoData) {
                        prompt += ` Additionally, add the provided logo image (the last image attached) as a subtle, semi-transparent watermark in the bottom-right corner. The watermark should not be obtrusive.`;
                    } else if (watermarkText.trim()) {
                        prompt += ` Additionally, add a subtle, semi-transparent text watermark in the bottom-right corner with the text: "${watermarkText}". The watermark should not be obtrusive.`;
                    }
                }

                const apiResult = await geminiService.editImage(prompt, sourceData, referenceData, watermarkLogoData);
                setResults(prev => [...prev, { ...apiResult, originalName: file.name }]);
            }

        } catch (err) {
            console.error(err);
            setError('An error occurred while processing the images. Please try again.');
        } finally {
            setIsLoading(false);
            setProgressMessage('');
        }
    };
    
    return (
        <div className="p-8 space-y-8">
            <div className="text-center">
                <h2 className="text-3xl font-bold text-white">Image Editor</h2>
                <p className="mt-2 text-base-300">Apply custom edits, studio-grade LUTs, and logo watermarks to your images in batches.</p>
            </div>
            
             <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="bg-base-900 p-4 rounded-lg border-2 border-dashed border-base-700">
                    <label htmlFor="source-files-input" className="cursor-pointer text-center block mb-2 text-sm text-base-300"><span className="font-semibold">Upload Source Images (up to 10)</span> or drag and drop</label>
                    <input id="source-files-input" type="file" multiple accept="image/*" onChange={handleSourceFileChange} className="hidden" />
                    {sourceFiles.length > 0 && (
                        <div className="mt-2 space-y-2 max-h-48 overflow-y-auto pr-2">
                            {sourceFiles.map((file, index) => (
                                <div key={`${file.name}-${index}`} className="flex items-center justify-between bg-base-800 p-2 rounded-md text-sm">
                                    <p className="text-base-100 truncate flex-1 mr-2" title={file.name}>{file.name}</p>
                                    <button onClick={() => removeSourceFile(index)} className="text-red-500 hover:text-red-400 flex-shrink-0" aria-label={`Remove ${file.name}`}>
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
                <FileUpload onFileUpload={setReferenceFile} accept="image/*" label="Upload Reference for Style (Optional)" />
            </div>

            <div className="max-w-3xl mx-auto space-y-6 bg-base-800 p-6 rounded-lg">
                <div className="bg-base-900 p-4 rounded-lg border border-base-700">
                    <div className="flex items-center gap-3">
                        <input
                            type="checkbox"
                            id="enhanceToHD"
                            checked={enhanceToHD}
                            onChange={(e) => setEnhanceToHD(e.target.checked)}
                            className="h-5 w-5 rounded border-base-600 bg-base-800 text-brand-primary focus:ring-brand-secondary cursor-pointer"
                        />
                        <label htmlFor="enhanceToHD" className="text-lg font-medium text-white cursor-pointer">Enhance to HD</label>
                    </div>
                    <p className="text-xs text-base-300 mt-1 ml-8">Turn your image into a high-definition version. The AI will upscale, sharpen, and restore details, including any text.</p>
                </div>

                 <div>
                    <label htmlFor="custom-command" className="block text-sm font-medium text-base-300 mb-2">1. Describe Your Edit Command</label>
                    <textarea
                        id="custom-command"
                        value={customCommand}
                        onChange={(e) => setCustomCommand(e.target.value)}
                        placeholder="e.g., Increase brightness, sharpen details, and smooth skin."
                        className="w-full bg-base-900 border border-base-700 text-white rounded-md p-3 focus:ring-brand-primary focus:border-brand-primary h-24 resize-y"
                    />
                </div>

                <div>
                    <label htmlFor="lut-select" className="block text-sm font-medium text-base-300 mb-2">2. Apply a Color Style (LUT)</label>
                    <select 
                        id="lut-select"
                        value={selectedLut} 
                        onChange={(e) => setSelectedLut(e.target.value)}
                        className="w-full bg-base-900 border border-base-700 text-white rounded-md px-4 py-3 focus:ring-brand-primary focus:border-brand-primary"
                    >
                        <option value="none">None</option>
                        <optgroup label="Cinematic">
                            <option value="cinematic_lut_teal_orange">Teal & Orange</option>
                            <option value="cinematic_lut_vintage">Vintage Film</option>
                            <option value="cinematic_lut_noir">Noir B&W</option>
                            <option value="cinematic_lut_cyberpunk">Cyberpunk Neon</option>
                            <option value="cinematic_lut_pastel">Pastel Dream</option>
                        </optgroup>
                        <optgroup label="Studio & Commercial">
                            <option value="studio_product">Crisp Product Shot</option>
                            <option value="studio_fashion">Warm Fashion Look</option>
                            <option value="studio_food">Vibrant Food Photography</option>
                            <option value="studio_portrait">Moody Portrait</option>
                            <option value="studio_real_estate">Bright & Airy Real Estate</option>
                            <option value="studio_corporate">Clean Corporate Blue</option>
                        </optgroup>
                         <optgroup label="Film Emulation">
                            <option value="film_kodachrome">Kodachrome 64 Look</option>
                            <option value="film_portra">Kodak Portra 400 Look</option>
                            <option value="film_cinestill">CineStill 800T Look</option>
                            <option value="film_fuji">Fuji Velvia Look</option>
                            <option value="film_bleach_bypass">Bleach Bypass</option>
                        </optgroup>
                        <optgroup label="Artistic & Creative">
                            <option value="artistic_duotone">Orange & Teal Duotone</option>
                            <option value="artistic_infrared">Faux Infrared</option>
                            <option value="artistic_cross_process">Cross-Processing</option>
                            <option value="artistic_sepia">Warm Sepia Tone</option>
                        </optgroup>
                        <optgroup label="Utility & Correction">
                            <option value="util_day_to_night">Day-for-Night</option>
                            <option value="util_golden_hour">Golden Hour Glow</option>
                            <option value="util_underwater">Underwater Correction</option>
                        </optgroup>
                    </select>
                </div>
                
                <div>
                    <label className="block text-sm font-medium text-base-300 mb-2">3. Add Watermark (Optional)</label>
                    <div className="bg-base-900 p-4 rounded-md space-y-4">
                        <div className="flex items-center gap-3">
                            <input type="checkbox" id="addWatermark" checked={addWatermark} onChange={(e) => setAddWatermark(e.target.checked)} className="h-4 w-4 rounded border-base-600 bg-base-800 text-brand-primary focus:ring-brand-secondary"/>
                            <label htmlFor="addWatermark" className="text-sm font-medium text-white">Enable Watermark</label>
                        </div>
                        {addWatermark && (
                            <div className="space-y-4">
                                <input 
                                    type="text" 
                                    value={watermarkText}
                                    onChange={(e) => setWatermarkText(e.target.value)}
                                    placeholder="Enter watermark text (if no logo)"
                                    className="w-full bg-base-800 border border-base-700 text-white rounded-md px-4 py-2 focus:ring-brand-primary focus:border-brand-primary"
                                />
                                <FileUpload onFileUpload={setWatermarkLogo} accept="image/png,image/svg+xml" label="Upload Watermark Logo (PNG, SVG)" />
                                {watermarkLogo && <p className="text-sm text-brand-secondary mt-2">Logo uploaded: {watermarkLogo.name}</p>}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="text-center">
                 <Button onClick={handleSubmit} isLoading={isLoading} disabled={sourceFiles.length === 0} className="w-full max-w-xs">
                    Process {sourceFiles.length > 0 ? `${sourceFiles.length} Image(s)`: 'Images'}
                </Button>
            </div>
            
            {error && <p className="text-red-500 text-center">{error}</p>}
            
            {isLoading && <Spinner message={progressMessage} />}
            
            {results.length > 0 && (
                <div className="bg-base-800 p-6 rounded-lg shadow-lg">
                    <h3 className="text-xl font-semibold mb-4">Results</h3>
                    <div className="space-y-6">
                        {results.map((result, index) => (
                             <div key={index} className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4 bg-base-900 rounded-lg">
                                <div>
                                    <h4 className="font-medium mb-2 truncate" title={result.originalName}>Processed: <span className="text-base-300">{result.originalName}</span></h4>
                                    <img src={result.imageUrl} alt={`Processed result for ${result.originalName}`} className="rounded-md w-full" />
                                    <DownloadController imageUrl={result.imageUrl} originalName={result.originalName} />
                                </div>
                                <div>
                                    <h4 className="font-medium mb-2">Explanation:</h4>
                                    <p className="text-base-300 bg-base-800 p-4 rounded-md h-full">{result.explanation}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default ImageVideoEditor;
