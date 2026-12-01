import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { readApiError } from '../apiErrors';
import './ProductFormPage.css';

let nextGalleryRowId = 0;
const emptyGalleryRow = () => ({ id: nextGalleryRowId++, file: null });

function ProductFormPage() {
    const { id } = useParams();
    const isEdit = Boolean(id);
    const { authHeader } = useAuth();
    const navigate = useNavigate();

    const [form, setForm] = useState({
        name: '',
        description: '',
        price: '',
        qtyInStock: '',
        weight: '',
        height: '',
        width: '',
        productLength: '',
        categoryIds: [],
        mainPhotoUrl: '',
    });
    const [categories, setCategories] = useState([]);
    const [existingImages, setExistingImages] = useState([]);
    const [mainPhotoFile, setMainPhotoFile] = useState(null);
    const [newGalleryFiles, setNewGalleryFiles] = useState(() => [emptyGalleryRow()]);
    const [loading, setLoading] = useState(isEdit);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);
    const [savedProductId, setSavedProductId] = useState(null);

    const mainPhotoPreview = useMemo(
        () => mainPhotoFile ? URL.createObjectURL(mainPhotoFile) : null,
        [mainPhotoFile]
    );

    useEffect(() => () => {
        if (mainPhotoPreview) URL.revokeObjectURL(mainPhotoPreview);
    }, [mainPhotoPreview]);

    useEffect(() => {
        fetch('/api/categories')
            .then(res => res.ok ? res.json() : [])
            .then(setCategories)
            .catch(() => {});
    }, []);

    useEffect(() => {
        if (!isEdit) return;
        fetch(`/api/products/${id}`)
            .then(res => res.ok ? res.json() : null)
            .then(product => {
                if (!product) { navigate('/sklep'); return; }
                setForm({
                    name: product.name || '',
                    description: product.description || '',
                    price: product.price != null ? String(product.price) : '',
                    qtyInStock: product.qtyInStock != null ? String(product.qtyInStock) : '',
                    weight: product.weight || '',
                    height: product.height || '',
                    width: product.width || '',
                    productLength: product.productLength || '',
                    categoryIds: (product.categories || []).map(c => c.id),
                    mainPhotoUrl: product.photo || '',
                });
                setExistingImages(
                    (product.images || []).filter(img => img.imageUrl !== product.photo)
                );
                setLoading(false);
            })
            .catch(() => navigate('/sklep'));
    }, [id, isEdit, navigate]);

    function handleChange(e) {
        const { name, value } = e.target;
        setForm(f => ({ ...f, [name]: value }));
    }

    function toggleCategory(catId) {
        setForm(f => ({
            ...f,
            categoryIds: f.categoryIds.includes(catId)
                ? f.categoryIds.filter(c => c !== catId)
                : [...f.categoryIds, catId],
        }));
    }

    async function deleteExistingImage(imageId) {
        setError(null);
        try {
            const res = await fetch(`/api/products/${id}/images/${imageId}`, {
                method: 'DELETE',
                headers: authHeader(),
            });
            if (!res.ok) {
                const apiError = await readApiError(res, 'Nie udało się usunąć zdjęcia.');
                setError(apiError.message);
                return;
            }
            setExistingImages(imgs => imgs.filter(img => img.id !== imageId));
        } catch {
            setError('Błąd połączenia z serwerem.');
        }
    }

    function setGalleryFile(rowId, file) {
        setNewGalleryFiles(rows => rows.map(row => row.id === rowId ? { ...row, file } : row));
    }

    function addGalleryFile() {
        setNewGalleryFiles(rows => [...rows, emptyGalleryRow()]);
    }

    function removeGalleryFile(rowId) {
        setNewGalleryFiles(rows => rows.filter(row => row.id !== rowId));
    }

    async function uploadFile(url, file, fallbackMessage) {
        const data = new FormData();
        data.append('file', file);
        const res = await fetch(url, {
            method: 'POST',
            headers: authHeader(),
            body: data,
        });
        if (!res.ok) {
            const apiError = await readApiError(res, fallbackMessage);
            throw new Error(apiError.message);
        }
        return res.json();
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setSaving(true);
        setError(null);

        const body = {
            name: form.name,
            description: form.description,
            price: parseFloat(form.price),
            qtyInStock: parseInt(form.qtyInStock, 10),
            weight: form.weight,
            height: form.height,
            width: form.width,
            productLength: form.productLength,
            categoryIds: form.categoryIds,
        };

        try {
            let productId = id || savedProductId;

            if (productId) {
                const res = await fetch(`/api/products/${productId}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json', ...authHeader() },
                    body: JSON.stringify(body),
                });
                if (!res.ok) {
                    const apiError = await readApiError(res, 'Nie udało się zapisać produktu.');
                    throw new Error(apiError.message);
                }
            } else {
                const res = await fetch('/api/products', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', ...authHeader() },
                    body: JSON.stringify(body),
                });
                if (!res.ok) {
                    const apiError = await readApiError(res, 'Nie udało się utworzyć produktu.');
                    throw new Error(apiError.message);
                }
                const product = await res.json();
                productId = product.id;
                setSavedProductId(product.id);
            }

            if (mainPhotoFile) {
                const product = await uploadFile(
                    `/api/products/${productId}/photo`,
                    mainPhotoFile,
                    'Nie udało się zapisać głównego zdjęcia.'
                );
                setForm(f => ({ ...f, mainPhotoUrl: product.photo || '' }));
                setMainPhotoFile(null);
            }

            for (const row of newGalleryFiles.filter(r => r.file)) {
                await uploadFile(
                    `/api/products/${productId}/images`,
                    row.file,
                    'Nie udało się zapisać zdjęcia galerii.'
                );
                setNewGalleryFiles(rows => {
                    const remaining = rows.filter(r => r.id !== row.id);
                    return remaining.length > 0 ? remaining : [emptyGalleryRow()];
                });
            }

            navigate(`/sklep/${productId}`);
        } catch (err) {
            setError(err.message || 'Nie udało się zapisać produktu.');
            setSaving(false);
        }
    }

    if (loading) return <p className="status-text">Ładowanie...</p>;

    return (
        <div className="pf-page">
            <div className="pf-inner">
                <Link to={isEdit ? `/sklep/${id}` : '/sklep'} className="breadcrumb">
                    ← {isEdit ? 'Produkt' : 'Sklep'}
                </Link>
                <h1 className="pf-title">{isEdit ? 'Edytuj produkt' : 'Nowy produkt'}</h1>

                <form onSubmit={handleSubmit} className="pf-form">
                    <section className="pf-section">
                        <h2 className="pf-section-title">Podstawowe informacje</h2>
                        <div className="pf-field">
                            <label>Nazwa *</label>
                            <input name="name" value={form.name} onChange={handleChange} required />
                        </div>
                        <div className="pf-row pf-row-2">
                            <div className="pf-field">
                                <label>Cena (zł) *</label>
                                <input name="price" type="number" step="0.01" min="0" value={form.price} onChange={handleChange} required />
                            </div>
                            <div className="pf-field">
                                <label>Stan magazynowy *</label>
                                <input name="qtyInStock" type="number" min="0" value={form.qtyInStock} onChange={handleChange} required />
                            </div>
                        </div>
                        <div className="pf-field">
                            <label>Opis</label>
                            <textarea name="description" value={form.description} onChange={handleChange} rows={4} />
                        </div>
                    </section>

                    <section className="pf-section">
                        <h2 className="pf-section-title">Szczegóły</h2>
                        <div className="pf-field">
                            <label>Waga</label>
                            <input name="weight" value={form.weight} onChange={handleChange} placeholder="np. 350g" />
                        </div>
                        <div className="pf-row">
                            <div className="pf-field">
                                <label>Wysokość</label>
                                <input name="height" value={form.height} onChange={handleChange} placeholder="np. 12 cm" />
                            </div>
                            <div className="pf-field">
                                <label>Szerokość</label>
                                <input name="width" value={form.width} onChange={handleChange} placeholder="np. 8 cm" />
                            </div>
                            <div className="pf-field">
                                <label>Głębokość</label>
                                <input name="productLength" value={form.productLength} onChange={handleChange} placeholder="np. 8 cm" />
                            </div>
                        </div>
                    </section>

                    <section className="pf-section">
                        <h2 className="pf-section-title">Kategorie</h2>
                        <div className="pf-categories">
                            {categories.map(cat => (
                                <label key={cat.id} className="pf-cat-label">
                                    <input
                                        type="checkbox"
                                        checked={form.categoryIds.includes(cat.id)}
                                        onChange={() => toggleCategory(cat.id)}
                                    />
                                    {cat.categoryName}
                                </label>
                            ))}
                        </div>
                    </section>

                    <section className="pf-section">
                        <h2 className="pf-section-title">Zdjęcia</h2>
                        <div className="pf-field">
                            <label>Główne zdjęcie</label>
                            <input
                                type="file"
                                accept=".jpg,.jpeg,.png,.webp,.gif"
                                onChange={e => setMainPhotoFile(e.target.files[0] || null)}
                            />
                            {(mainPhotoPreview || form.mainPhotoUrl) && (
                                <img src={mainPhotoPreview || form.mainPhotoUrl} alt="podgląd" className="pf-preview" />
                            )}
                        </div>

                        {isEdit && existingImages.length > 0 && (
                            <div className="pf-field">
                                <label>Istniejące zdjęcia galerii</label>
                                <div className="pf-existing-images">
                                    {existingImages.map(img => (
                                        <div key={img.id} className="pf-existing-img">
                                            <img src={img.imageUrl} alt="" />
                                            <button
                                                type="button"
                                                className="pf-remove-img"
                                                onClick={() => deleteExistingImage(img.id)}
                                            >×</button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="pf-field">
                            <label>Dodaj zdjęcia galerii</label>
                            {newGalleryFiles.map(row => (
                                <div key={row.id} className="pf-gallery-row">
                                    <input
                                        type="file"
                                        accept=".jpg,.jpeg,.png,.webp,.gif"
                                        onChange={e => setGalleryFile(row.id, e.target.files[0] || null)}
                                    />
                                    {newGalleryFiles.length > 1 && (
                                        <button type="button" className="pf-remove-url" onClick={() => removeGalleryFile(row.id)}>×</button>
                                    )}
                                </div>
                            ))}
                            <button type="button" className="pf-add-url" onClick={addGalleryFile}>
                                + Dodaj kolejne zdjęcie
                            </button>
                        </div>
                    </section>

                    {error && <p className="pf-error">{error}</p>}

                    <div className="pf-actions">
                        <button type="submit" className="pf-btn-save" disabled={saving}>
                            {saving ? 'Zapisywanie...' : isEdit ? 'Zapisz zmiany' : 'Dodaj produkt'}
                        </button>
                        <Link to={isEdit ? `/sklep/${id}` : '/sklep'} className="pf-btn-cancel">
                            Anuluj
                        </Link>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default ProductFormPage;
