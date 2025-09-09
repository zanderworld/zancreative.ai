
import React, { useState } from 'react';
import FileUpload from '../ui/FileUpload';
import Button from '../ui/Button';
import Spinner from '../ui/Spinner';

const AudioCleanup: React.FC = () => {
    const [audioFile, setAudioFile] = useState<File | null>(null);
    const [cleanupMode, setCleanupMode] = useState('basic');
    const [isLoading, setIsLoading] = useState(false);
    const [resultUrl, setResultUrl] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const handleFileSelect = (file: File) => {
        setAudioFile(file);
        setResultUrl(null); 
        setError(null);
    };

    const handleSubmit = async () => {
        if (!audioFile) {
            setError('Please upload an audio file.');
            return;
        }

        setError(null);
        setIsLoading(true);
        setResultUrl(null);

        // Simulate a delay for AI processing
        setTimeout(() => {
            const url = URL.createObjectURL(audioFile);
            setResultUrl(url);
            setIsLoading(false);
        }, 4000); 
    };
    
    const getDownloadFileName = (extension: string) => {
        if (!audioFile) return `cleaned_audio.${extension}`;
        const nameWithoutExtension = audioFile.name.split('.').slice(0, -1).join('.');
        return `${nameWithoutExtension}_cleaned.${extension}`;
    }

    return (
        <div className="p-8 space-y-8">
            <div className="text-center">
                <h2 className="text-3xl font-bold text-white">Audio Cleanup & Mixing</h2>
                <p className="mt-2 text-base-300">Import raw audio to automatically remove noise, balance EQ, and enhance speech.</p>
                <p className="mt-1 text-sm text-brand-secondary font-medium">Free to use for files under 90 minutes.</p>
            </div>
            
            <div className="max-w-3xl mx-auto space-y-6">
                <FileUpload onFileUpload={handleFileSelect} accept="audio/wav,audio/mpeg,audio/mp4" label="Upload Audio File (WAV, MP3, M4A)" />

                <div>
                    <h3 className="mb-2 text-center font-semibold text-white">Choose Cleanup Mode</h3>
                    <fieldset className="flex justify-center gap-4 flex-wrap">
                        <legend className="sr-only">Cleanup Mode</legend>
                        <div>
                            <input type="radio" name="cleanup-mode" id="basic" value="basic" checked={cleanupMode === 'basic'} onChange={(e) => setCleanupMode(e.target.value)} className="peer hidden" />
                            <label htmlFor="basic" className="block cursor-pointer rounded-lg border border-base-700 bg-base-800 p-4 text-sm font-medium shadow-sm hover:border-gray-500 peer-checked:border-brand-primary peer-checked:ring-1 peer-checked:ring-brand-primary">
                                <p className="text-white">Basic Clean</p>
                                <p className="mt-1 text-xs text-base-300">Noise, hiss & hum removal.</p>
                            </label>
                        </div>
                        <div>
                            <input type="radio" name="cleanup-mode" id="voice" value="voice" checked={cleanupMode === 'voice'} onChange={(e) => setCleanupMode(e.target.value)} className="peer hidden" />
                            <label htmlFor="voice" className="block cursor-pointer rounded-lg border border-base-700 bg-base-800 p-4 text-sm font-medium shadow-sm hover:border-gray-500 peer-checked:border-brand-primary peer-checked:ring-1 peer-checked:ring-brand-primary">
                                <p className="text-white">Voice Isolation</p>
                                <p className="mt-1 text-xs text-base-300">Focus on speech clarity.</p>
                            </label>
                        </div>
                        <div>
                            <input type="radio" name="cleanup-mode" id="studio" value="studio" checked={cleanupMode === 'studio'} onChange={(e) => setCleanupMode(e.target.value)} className="peer hidden" />
                            <label htmlFor="studio" className="block cursor-pointer rounded-lg border border-base-700 bg-base-800 p-4 text-sm font-medium shadow-sm hover:border-gray-500 peer-checked:border-brand-primary peer-checked:ring-1 peer-checked:ring-brand-primary">
                                <p className="text-white">Studio Mix</p>
                                <p className="mt-1 text-xs text-base-300">EQ balance & normalization.</p>
                            </label>
                        </div>
                    </fieldset>
                </div>
                
                <Button onClick={handleSubmit} isLoading={isLoading} disabled={!audioFile} className="w-full !mt-8">
                    {isLoading ? 'Processing Audio...' : 'Clean Audio'}
                </Button>
            </div>
            
            {error && <p className="text-red-500 text-center">{error}</p>}
            
            {isLoading && <Spinner message="Applying AI audio enhancements... this can take a moment." />}
            
            {resultUrl && (
                <div className="max-w-3xl mx-auto bg-base-800 p-6 rounded-lg shadow-lg">
                    <h3 className="text-xl font-semibold mb-4">Your Cleaned Audio Preview</h3>
                    <audio controls src={resultUrl} className="w-full rounded-md" />
                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                         <a href={resultUrl} download={getDownloadFileName('wav')} className="inline-block text-center bg-brand-secondary hover:bg-purple-700 text-white font-bold py-3 px-4 rounded transition-colors">
                            Download WAV
                        </a>
                        <a href={resultUrl} download={getDownloadFileName('mp3')} className="inline-block text-center bg-base-700 hover:bg-base-600 text-white font-bold py-3 px-4 rounded transition-colors">
                            Download MP3 (320kbps)
                        </a>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AudioCleanup;
