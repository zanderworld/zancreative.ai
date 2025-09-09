
import React, { useState } from 'react';
import { Module } from './types';
import { MODULE_CONFIG } from './constants';
import ImageVideoEditor from './components/modules/ImageVideoEditor';
import AudioCleanup from './components/modules/AudioCleanup';
import MotionGraphics from './components/modules/MotionGraphics';
import StoryboardCreator from './components/modules/StoryboardCreator';
import BrandingAdvisor from './components/modules/BrandingAdvisor';
import RealTimeImageGen from './components/modules/RealTimeImageGen';
import PosterDesign from './components/modules/PosterDesign';
import VisualStoryboardAnimeCreator from './components/modules/VisualStoryboardAnimeCreator';

const Sidebar: React.FC<{ activeModule: Module; setActiveModule: (module: Module) => void }> = ({ activeModule, setActiveModule }) => (
    <aside className="w-72 bg-base-800 p-4 flex flex-col">
        <div className="text-2xl font-bold text-white mb-8 text-center">Zancreative<span className="text-brand-primary">.ai</span></div>
        <nav className="flex flex-col space-y-2">
            {Object.values(Module).map((module) => (
                <button
                    key={module}
                    onClick={() => setActiveModule(module)}
                    className={`flex items-center space-x-3 p-3 rounded-md text-left transition-colors ${
                        activeModule === module
                            ? 'bg-brand-primary text-white'
                            : 'text-base-300 hover:bg-base-700 hover:text-white'
                    }`}
                >
                    {MODULE_CONFIG[module].icon}
                    <span className="text-sm font-medium">{MODULE_CONFIG[module].name}</span>
                </button>
            ))}
        </nav>
    </aside>
);

const App: React.FC = () => {
    const [activeModule, setActiveModule] = useState<Module>(Module.VISUAL_STORYBOARD_ANIME);

    const renderModule = () => {
        switch (activeModule) {
            case Module.VISUAL_STORYBOARD_ANIME:
                return <VisualStoryboardAnimeCreator />;
            case Module.REAL_TIME_IMAGE_GEN:
                return <RealTimeImageGen />;
            case Module.POSTER_DESIGN:
                return <PosterDesign />;
            case Module.IMAGE_VIDEO:
                return <ImageVideoEditor />;
            case Module.AUDIO:
                return <AudioCleanup />;
            case Module.MOTION_GRAPHICS:
                return <MotionGraphics />;
            case Module.STORYBOARD:
                return <StoryboardCreator />;
            case Module.BRANDING:
                return <BrandingAdvisor />;
            default:
                return <VisualStoryboardAnimeCreator />;
        }
    };

    return (
        <div className="flex h-screen bg-base-900 text-base-100">
            <Sidebar activeModule={activeModule} setActiveModule={setActiveModule} />
            <main className="flex-1 overflow-y-auto">
                {renderModule()}
            </main>
        </div>
    );
};

export default App;