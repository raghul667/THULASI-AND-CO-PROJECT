import Category from '../models/Category.js';
import Product from '../models/Product.js';
import { generateSequenceId } from '../utils/idGenerator.js';

function escapeRegex(value = '') {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * GET /api/admin/categories
 */
export async function listCategories(req, res, next) {
  try {
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || 'All').trim();

    const filter = {};
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: regex }, { categoryId: regex }, { description: regex }];
    }
    if (status && status !== 'All') {
      filter.status = status;
    }

    const [categories, productCounts] = await Promise.all([
      Category.find(filter).sort({ createdAt: -1 }).lean(),
      Product.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]),
    ]);

    const countMap = new Map(productCounts.map((item) => [String(item._id), item.count]));
    const enriched = categories.map((cat) => ({
      ...cat,
      productCount: countMap.get(String(cat._id)) || 0,
    }));

    res.status(200).json({
      success: true,
      data: {
        categories: enriched,
        total: enriched.length,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/admin/categories
 */
export async function createCategory(req, res, next) {
  try {
    const { name, description, status } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Category name is required.',
      });
    }

    const trimmedName = String(name).trim();
    const duplicate = await Category.findOne({
      name: new RegExp(`^${escapeRegex(trimmedName)}$`, 'i'),
    });
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: 'A category with this name already exists.',
      });
    }

    const categoryId = await generateSequenceId({
      counterKey: 'categoryId',
      prefix: 'THC-CAT-',
      model: Category,
      field: 'categoryId',
    });

    const imagePath = req.file
      ? `/uploads/categories/${req.file.filename}`
      : String(req.body.image || '').trim();

    const category = await Category.create({
      categoryId,
      name: trimmedName,
      description: String(description || '').trim(),
      image: imagePath,
      status: status === 'Inactive' ? 'Inactive' : 'Active',
    });

    res.status(201).json({
      success: true,
      message: `Category "${category.name}" created (${category.categoryId}).`,
      data: { category },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/admin/categories/:id
 */
export async function updateCategory(req, res, next) {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found.',
      });
    }

    const { name, description, status } = req.body;
    if (name !== undefined && String(name).trim()) {
      const trimmed = String(name).trim();
      const duplicate = await Category.findOne({
        name: new RegExp(`^${escapeRegex(trimmed)}$`, 'i'),
        _id: { $ne: category._id },
      });
      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: 'Another category already uses this name.',
        });
      }
      category.name = trimmed;
    }

    if (description !== undefined) category.description = String(description).trim();
    if (status === 'Active' || status === 'Inactive') category.status = status;
    if (req.file) {
      category.image = `/uploads/categories/${req.file.filename}`;
    } else if (req.body.image !== undefined) {
      category.image = String(req.body.image).trim();
    }

    await category.save();

    res.status(200).json({
      success: true,
      message: `Category "${category.name}" updated.`,
      data: { category },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/admin/categories/:id
 * Prevents deletion when products remain associated unless reassignToCategoryId is provided.
 */
export async function deleteCategory(req, res, next) {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found.',
      });
    }

    const associatedCount = await Product.countDocuments({ category: category._id });
    const reassignTo = req.query.reassignTo || req.body?.reassignToCategoryId;

    if (associatedCount > 0) {
      if (!reassignTo) {
        return res.status(409).json({
          success: false,
          requiresReassignment: true,
          associatedProductCount: associatedCount,
          message: `Cannot delete "${category.name}" because ${associatedCount} product(s) are assigned to it. Select a target category to reassign those products first.`,
        });
      }

      if (String(reassignTo) === String(category._id)) {
        return res.status(400).json({
          success: false,
          message: 'Cannot reassign products to the same category being deleted.',
        });
      }

      const targetCategory = await Category.findById(reassignTo);
      if (!targetCategory) {
        return res.status(404).json({
          success: false,
          message: 'Target reassignment category not found.',
        });
      }

      await Product.updateMany(
        { category: category._id },
        { $set: { category: targetCategory._id } }
      );
    }

    await category.deleteOne();

    res.status(200).json({
      success: true,
      message:
        associatedCount > 0
          ? `Reassigned ${associatedCount} product(s) and deleted category "${category.name}".`
          : `Deleted category "${category.name}".`,
    });
  } catch (error) {
    next(error);
  }
}
