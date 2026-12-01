import React from 'react';
import { Link } from 'react-router-dom';
import cuencaImg from './icons/cuenca.svg';
import './CreatorPage.css';

function CreatorPage() {
    return (
        <div className="creator-page">
            <div className="creator-inner">
                <h1 className="creator-title">Jaki obiekt chcesz zaprojektować?</h1>
                <p className="creator-subtitle">Wybierz produkt i stwórz coś wyjątkowego</p>

                <div className="creator-options">
                    <Link to="/kreator/kafelki" className="creator-option">
                        <div className="creator-preview">
                            <img src={cuencaImg} alt="Kafelek Cuenca" className="creator-preview-img" />
                        </div>
                        <span className="option-label">Kreator Kafelków</span>
                        <span className="option-desc">Zaprojektuj swój unikalny kafelek</span>
                    </Link>
                </div>
            </div>
        </div>
    );
}

export default CreatorPage;
