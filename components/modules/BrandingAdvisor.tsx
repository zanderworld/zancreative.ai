import React, { useState, useRef, useEffect } from 'react';
import Button from '../ui/Button';
import * as geminiService from '../../services/geminiService';
import { ChatMessage } from '../../types';

const BrandingAdvisor: React.FC = () => {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(scrollToBottom, [messages]);

    const handleSendMessage = async () => {
        if (!input.trim()) return;

        const userMessage: ChatMessage = { sender: 'user', text: input };
        setMessages(prev => [...prev, userMessage]);
        setInput('');
        setIsLoading(true);

        try {
            // Fix: Explicitly type the 'role' to prevent TypeScript from widening it to a generic 'string'.
            // This ensures the `history` object matches the type expected by `getBrandingAdvice`.
            const history = messages.map(msg => {
                const role: 'user' | 'model' = msg.sender === 'user' ? 'user' : 'model';
                return {
                    role,
                    message: msg.text
                };
            });
            const aiResponseText = await geminiService.getBrandingAdvice(input, history);
            const aiMessage: ChatMessage = { sender: 'ai', text: aiResponseText };
            setMessages(prev => [...prev, aiMessage]);
        } catch (error) {
            console.error(error);
            const errorMessage: ChatMessage = { sender: 'ai', text: 'Sorry, I encountered an error. Please try again.' };
            setMessages(prev => [...prev, errorMessage]);
        } finally {
            setIsLoading(false);
        }
    };
    
    return (
        <div className="p-8 h-full flex flex-col">
            <div className="text-center mb-8">
                <h2 className="text-3xl font-bold text-white">Branding & Digital Marketing Advisor</h2>
                <p className="mt-2 text-base-300">Your AI consultant for branding, campaigns, and content strategy.</p>
            </div>
            
            <div className="flex-1 overflow-y-auto bg-base-800 rounded-lg p-4 space-y-4">
                {messages.length === 0 && (
                    <div className="flex items-center justify-center h-full">
                        <p className="text-base-600">Ask a question to get started. e.g., "Give me a content calendar for a new coffee brand."</p>
                    </div>
                )}
                {messages.map((msg, index) => (
                    <div key={index} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-xl p-3 rounded-lg ${msg.sender === 'user' ? 'bg-brand-primary' : 'bg-base-700'}`}>
                            <div className="prose prose-invert max-w-none text-white whitespace-pre-wrap">{msg.text}</div>
                        </div>
                    </div>
                ))}
                 <div ref={messagesEndRef} />
            </div>

            <div className="mt-4 flex gap-4">
                <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && !isLoading && handleSendMessage()}
                    placeholder="Ask about marketing, branding, etc."
                    className="flex-1 bg-base-800 border border-base-700 text-white rounded-md p-3 focus:ring-brand-primary focus:border-brand-primary"
                    disabled={isLoading}
                />
                <Button onClick={handleSendMessage} isLoading={isLoading} disabled={!input.trim()}>
                    Send
                </Button>
            </div>
        </div>
    );
};

export default BrandingAdvisor;