const db = require('../config/database');

function safeParseJson(val, fallback) {
  if (!val) return fallback;
  if (Array.isArray(val) || typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

function hydrateProduct(row) {
  if (!row) return null;
  const sizes = safeParseJson(row.sizes_json, ['All Size']);
  const gallery = safeParseJson(row.gallery_json, row.image_url ? [row.image_url] : []);
  return {
    id: Number(row.id),
    categoryId: Number(row.category_id),
    category: row.category_name || 'Women',
    categorySlug: row.category_slug || 'women',
    sku: row.sku,
    name: row.name,
    slug: row.slug,
    originRegion: row.origin_region || 'Nusa Tenggara Timur',
    weavingType: row.weaving_type || 'Tenun Ikat Tradisional',
    material: row.material || '100% Handwoven Cotton',
    price: Number(row.price),
    stock: Number(row.stock),
    sizes,
    image: row.image_url || 'assets/images/models/1.jpg',
    gallery: gallery.length > 0 ? gallery : [row.image_url || 'assets/images/models/1.jpg'],
    description: row.description || '',
    careInstructions: row.care_instructions || '',
    isFeatured: Boolean(row.is_featured),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const productRepository = {
  async findCategories(executor = db) {
    const rows = await executor.query(
      `SELECT c.id, c.name, c.slug, c.pillar_title AS pillarTitle,
              c.description, c.image_url AS imageUrl, c.sort_order AS sortOrder,
              COUNT(CASE WHEN p.status = 'active' THEN 1 END) AS productCount
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id
       GROUP BY c.id
       ORDER BY c.sort_order ASC`
    );
    return rows.map((r) => ({
      ...r,
      id: Number(r.id),
      sortOrder: Number(r.sortOrder),
      productCount: Number(r.productCount),
    }));
  },

  async findCategoryBySlugOrName(identifier, executor = db) {
    if (!identifier) return null;
    if (/^\d+$/.test(String(identifier))) {
      return executor.get('SELECT * FROM categories WHERE id = ?', [Number(identifier)]);
    }
    return executor.get(
      'SELECT * FROM categories WHERE LOWER(slug) = LOWER(?) OR LOWER(name) = LOWER(?)',
      [identifier, identifier]
    );
  },

  async findAll(filters = {}, executor = db) {
    const conditions = [];
    const params = [];

    if (!filters.includeAllStatuses) {
      conditions.push("p.status = 'active'");
    } else if (filters.status && filters.status !== 'all') {
      conditions.push('p.status = ?');
      params.push(filters.status);
    }

    if (filters.category && filters.category !== 'all') {
      conditions.push('(LOWER(c.slug) = LOWER(?) OR LOWER(c.name) = LOWER(?))');
      params.push(filters.category, filters.category);
    }

    if (filters.featured === 'true' || filters.featured === true) {
      conditions.push('p.is_featured = 1');
    }

    if (filters.search) {
      const likeTerm = `%${String(filters.search).trim()}%`;
      conditions.push(
        '(p.name LIKE ? OR p.sku LIKE ? OR p.origin_region LIKE ? OR p.weaving_type LIKE ? OR p.description LIKE ?)'
      );
      params.push(likeTerm, likeTerm, likeTerm, likeTerm, likeTerm);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    let orderBy = 'p.is_featured DESC, p.id ASC';
    if (filters.sort === 'price_asc') orderBy = 'p.price ASC';
    else if (filters.sort === 'price_desc') orderBy = 'p.price DESC';
    else if (filters.sort === 'newest') orderBy = 'p.id DESC';
    else if (filters.sort === 'name_asc') orderBy = 'p.name ASC';

    const rows = await executor.query(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       JOIN categories c ON c.id = p.category_id
       ${whereClause}
       ORDER BY ${orderBy}`,
      params
    );

    return rows.map(hydrateProduct);
  },

  async findByIdOrSlug(identifier, executor = db) {
    const isNumeric = /^\d+$/.test(String(identifier));
    const row = await executor.get(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE ${isNumeric ? 'p.id = ?' : '(p.slug = ? OR p.sku = ?)'}`,
      isNumeric ? [Number(identifier)] : [identifier, identifier]
    );
    return hydrateProduct(row);
  },

  async create(productData, executor = db) {
    const res = await executor.run(
      `INSERT INTO products (
        category_id, sku, name, slug, origin_region, weaving_type, material,
        price, stock, sizes_json, image_url, gallery_json, description,
        care_instructions, is_featured, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        productData.categoryId,
        productData.sku,
        productData.name,
        productData.slug,
        productData.originRegion,
        productData.weavingType,
        productData.material,
        productData.price,
        productData.stock,
        JSON.stringify(productData.sizes),
        productData.image,
        JSON.stringify(productData.gallery),
        productData.description,
        productData.careInstructions,
        productData.isFeatured ? 1 : 0,
        productData.status || 'active',
      ]
    );
    return this.findByIdOrSlug(res.insertId, executor);
  },

  async update(id, productData, executor = db) {
    await executor.run(
      `UPDATE products SET
        category_id = ?, sku = ?, name = ?, slug = ?,
        origin_region = ?, weaving_type = ?, material = ?,
        price = ?, stock = ?, sizes_json = ?, image_url = ?, gallery_json = ?,
        description = ?, care_instructions = ?, is_featured = ?, status = ?,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [
        productData.categoryId,
        productData.sku,
        productData.name,
        productData.slug,
        productData.originRegion,
        productData.weavingType,
        productData.material,
        productData.price,
        productData.stock,
        JSON.stringify(productData.sizes),
        productData.image,
        JSON.stringify(productData.gallery),
        productData.description,
        productData.careInstructions,
        productData.isFeatured ? 1 : 0,
        productData.status,
        id,
      ]
    );
    return this.findByIdOrSlug(id, executor);
  },

  async deleteById(id, executor = db) {
    return executor.run('DELETE FROM products WHERE id = ?', [id]);
  },

  async decrementStock(id, quantity, executor = db) {
    const res = await executor.run(
      `UPDATE products
       SET stock = stock - ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND stock >= ?`,
      [quantity, id, quantity]
    );
    return res.affectedRows > 0;
  },

  async incrementStock(id, quantity, executor = db) {
    return executor.run(
      `UPDATE products
       SET stock = stock + ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [quantity, id]
    );
  },
};

module.exports = productRepository;
