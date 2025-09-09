import React, { useState, useEffect } from 'react';
import Button from '../ui/Button';
import Spinner from '../ui/Spinner';
import * as geminiService from '../../services/geminiService';
import { VIDEO_GENERATION_MESSAGES } from '../../constants';
import FileUpload from '../ui/FileUpload';

const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = error => reject(error);
    });
};

const MotionGraphics: React.FC = () => {
    const [prompt, setPrompt] = useState('');
    const [assetFile, setAssetFile] = useState<File | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [videoUrl, setVideoUrl] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loadingMessage, setLoadingMessage] = useState(VIDEO_GENERATION_MESSAGES[0]);

    useEffect(() => {
        // Fix: Replace NodeJS.Timeout with ReturnType<typeof setInterval> to avoid Node-specific types in a browser environment.
        let interval: ReturnType<typeof setInterval>;
        if (isLoading) {
            interval = setInterval(() => {
                setLoadingMessage(prev => {
                    const currentIndex = VIDEO_GENERATION_MESSAGES.indexOf(prev);
                    const nextIndex = (currentIndex + 1) % VIDEO_GENERATION_MESSAGES.length;
                    return VIDEO_GENERATION_MESSAGES[nextIndex];
                });
            }, 3000);
        }
        return () => {
            if (interval) clearInterval(interval);
        };
    }, [isLoading]);

    const handleSubmit = async () => {
        if (!prompt.trim()) {
            setError('Please enter a prompt for your animation.');
            return;
        }
        setError(null);
        setIsLoading(true);
        setVideoUrl(null);
        setLoadingMessage(VIDEO_GENERATION_MESSAGES[0]);

        try {
            let assetData: { data: string; mimeType: string } | undefined = undefined;
            if (assetFile) {
                const assetBase64 = await fileToBase64(assetFile);
                assetData = { data: assetBase64, mimeType: assetFile.type };
            }
            const url = await geminiService.generateVideo(prompt, assetData);
            setVideoUrl(url);
        } catch (err) {
            console.error(err);
            setError('An error occurred while generating the video. Please try again.');
        } finally {
            setIsLoading(false);
        }
    };
    
    return (
        <div className="p-8 space-y-8">
            <div className="text-center">
                <h2 className="text-3xl font-bold text-white">Motion Graphics & Animation</h2>
                <p className="mt-2 text-base-300">Generate animations, titles, and intros from a text prompt and an optional image.</p>
            </div>
            
            <div className="max-w-3xl mx-auto space-y-4">
                <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="e.g., A neon hologram of a cat driving a sports car at top speed"
                    className="w-full bg-base-800 border border-base-700 text-white rounded-md p-4 focus:ring-brand-primary focus:border-brand-primary h-28 resize-none"
                />
                <FileUpload onFileUpload={setAssetFile} accept="image/*" label="Upload Asset to Animate (Optional)" />
                {assetFile && (
                    <div className="text-center text-sm text-brand-secondary">
                        Asset uploaded: {assetFile.name}
                    </div>
                )}
                <Button onClick={handleSubmit} isLoading={isLoading} disabled={!prompt.trim()} className="w-full">
                    Generate Video
                </Button>
            </div>
            
            {error && <p className="text-red-500 text-center">{error}</p>}
            
            {isLoading && <Spinner message={loadingMessage} />}
            
            {videoUrl && (
                <div className="max-w-3xl mx-auto bg-base-800 p-6 rounded-lg shadow-lg">
                    <h3 className="text-xl font-semibold mb-4">Generated Video</h3>
                    <video controls src={videoUrl} className="w-full rounded-md" />
                    <a href={videoUrl} download="generated-video.mp4" className="mt-4 inline-block w-full text-center bg-brand-secondary hover:bg-purple-700 text-white font-bold py-2 px-4 rounded transition-colors">
                        Download Video
                    </a>
                </div>
            )}
        </div>
    );
};

export default MotionGraphics;