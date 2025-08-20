// controllers/optionsController.js
const db = require('../config/db');

// Promise wrapper function
const queryPromise = (sql, params = []) => {
    return new Promise((resolve, reject) => {
        db.query(sql, params, (error, results) => {
            if (error) reject(error);
            else resolve(results);
        });
    });
};

// SEÇENEK YÖNETİMİ (PRODUCT OPTIONS)
const getAllOptions = async (req, res) => {
    try {
        const options = await queryPromise('SELECT * FROM product_options WHERE is_active = 1');
        res.json(options);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const createOption = async (req, res) => {
    const { name, description, type } = req.body;
    try {
        const result = await queryPromise(
            'INSERT INTO product_options (name, description, type) VALUES (?, ?, ?)',
            [name, description, type]
        );
        
        res.status(201).json({ 
            id: result.insertId, 
            name, 
            description, 
            type 
        });
    } catch (error) {
        console.error('Option oluşturma hatası:', error);
        res.status(500).json({ error: error.message });
    }
};

const updateOption = async (req, res) => {
    const { id } = req.params;
    const { name, description, type, is_active } = req.body;
    try {
        await queryPromise(
            'UPDATE product_options SET name = ?, description = ?, type = ?, is_active = ? WHERE id = ?',
            [name, description, type, is_active, id]
        );
        res.json({ id, name, description, type, is_active });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const deleteOption = async (req, res) => {
    const { id } = req.params;
    try {
        await queryPromise('DELETE FROM product_options WHERE id = ?', [id]);
        res.json({ message: 'Option deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// SEÇENEK DEĞERLERİ YÖNETİMİ (OPTION VALUES)
const getAllOptionValues = async (req, res) => {
    try {
        const values = await queryPromise(`
            SELECT ov.*, po.name as option_name 
            FROM option_values ov
            JOIN product_options po ON ov.option_id = po.id
            WHERE ov.is_active = 1
        `);
        res.json(values);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const createOptionValue = async (req, res) => {
    const { option_id, value, price_adjustment } = req.body;
    try {
        const result = await queryPromise(
            'INSERT INTO option_values (option_id, value, price_adjustment) VALUES (?, ?, ?)',
            [option_id, value, price_adjustment]
        );
        res.status(201).json({ 
            id: result.insertId, 
            option_id, 
            value, 
            price_adjustment 
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const updateOptionValue = async (req, res) => {
    const { id } = req.params;
    const { value, price_adjustment, is_active } = req.body;
    try {
        await queryPromise(
            'UPDATE option_values SET value = ?, price_adjustment = ?, is_active = ? WHERE id = ?',
            [value, price_adjustment, is_active, id]
        );
        res.json({ id, value, price_adjustment, is_active });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const deleteOptionValue = async (req, res) => {
    const { id } = req.params;
    try {
        await queryPromise('DELETE FROM option_values WHERE id = ?', [id]);
        res.json({ message: 'Option value deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// ÜRÜN-SEÇENEK İLİŞKİSİ YÖNETİMİ (PRODUCT-OPTION MAPPINGS)
const getProductOptions = async (req, res) => {
    const { id } = req.params;
    try {
        const options = await queryPromise(`
            SELECT 
                po.*,
                pom.is_required, 
                GROUP_CONCAT(
                    JSON_OBJECT(
                        'id', ov.id, 
                        'value', ov.value, 
                        'price_adjustment', ov.price_adjustment
                    )
                ) as option_values
            FROM product_options po
            JOIN product_option_mappings pom ON po.id = pom.option_id
            LEFT JOIN option_values ov ON po.id = ov.option_id
            WHERE pom.product_id = ? AND po.is_active = 1
            GROUP BY po.id
        `, [id]);

        const formattedOptions = options.map(opt => ({
            ...opt,
            values: opt.option_values ? JSON.parse(`[${opt.option_values}]`) : []
        }));

        res.json(formattedOptions);
    } catch (error) {
        console.error('Error getting product options:', error);
        res.status(500).json({ error: error.message });
    }
};

const assignOptionsToProduct = async (req, res) => {
    const { id } = req.params;
    const { options } = req.body;
    
    try {
        // Önce mevcut seçenekleri sil
        await queryPromise('DELETE FROM product_option_mappings WHERE product_id = ?', [id]);
        
        // Yeni seçenekleri ekle
        for (const option of options) {
            await queryPromise(
                'INSERT INTO product_option_mappings (product_id, option_id, is_required) VALUES (?, ?, ?)',
                [id, option.option_id, option.is_required]
            );
        }

        // Products tablosundaki options alanını güncelle
        const optionsData = await Promise.all(options.map(async (option) => {
            const [optionDetails] = await queryPromise(
                'SELECT name FROM product_options WHERE id = ?',
                [option.option_id]
            );
            return {
                name: optionDetails.name,
                price_modifier: 0, // Varsayılan fiyat değiştirici
                is_required: option.is_required
            };
        }));

        await queryPromise(
            'UPDATE products SET options = ? WHERE id = ?',
            [JSON.stringify(optionsData), id]
        );
        
        res.json({ message: 'Options assigned successfully' });
    } catch (error) {
        console.error('Error assigning options:', error);
        res.status(500).json({ error: error.message });
    }
};

const removeOptionFromProduct = async (req, res) => {
    const { id, optionId } = req.params;
    try {
        // Seçeneği product_option_mappings tablosundan kaldır
        await queryPromise(
            'DELETE FROM product_option_mappings WHERE product_id = ? AND option_id = ?',
            [id, optionId]
        );

        // Products tablosundaki options alanını güncelle
        // Önce mevcut options'ları al
        const [product] = await queryPromise(
            'SELECT options FROM products WHERE id = ?',
            [id]
        );

        const [removedOption] = await queryPromise(
            'SELECT name FROM product_options WHERE id = ?',
            [optionId]
        );

        let currentOptions = [];
        if (product.options) {
            currentOptions = JSON.parse(product.options);
            // Kaldırılan seçeneği filtrele
            currentOptions = currentOptions.filter(opt => opt.name !== removedOption.name);
        }

        // Güncellenmiş options'ları kaydet
        await queryPromise(
            'UPDATE products SET options = ? WHERE id = ?',
            [JSON.stringify(currentOptions), id]
        );

        res.json({ 
            message: 'Option removed from product successfully',
            product_id: id,
            removed_option_id: optionId
        });
    } catch (error) {
        console.error('Error removing option:', error);
        res.status(500).json({ error: error.message });
    }
};

// Seçenek değerlerini toplu olarak getir
const getOptionWithValues = async (req, res) => {
    const { id } = req.params;
    try {
        const [option] = await queryPromise('SELECT * FROM product_options WHERE id = ?', [id]);
        if (!option) {
            return res.status(404).json({ message: 'Option not found' });
        }

        const values = await queryPromise(
            'SELECT * FROM option_values WHERE option_id = ? AND is_active = 1',
            [id]
        );

        res.json({
            ...option,
            values
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

module.exports = {
    getAllOptions,
    createOption,
    updateOption,
    deleteOption,
    getAllOptionValues,
    createOptionValue,
    updateOptionValue,
    deleteOptionValue,
    getProductOptions,
    assignOptionsToProduct,
    removeOptionFromProduct,
    getOptionWithValues
};