
import React from 'react';

interface SpinnerProps {
    message?: string;
}

const Spinner: React.FC<SpinnerProps> = ({ message }) => {
    return (
        <div className="flex flex-col items-center justify-center gap-4 my-8">
            <div className="w-12 h-12 border-4 border-base-600 border-t-brand-primary rounded-full animate-spin"></div>
            {message && <p className="text-base-300 text-center">{message}</p>}
        </div>
    );
};

export default Spinner;
