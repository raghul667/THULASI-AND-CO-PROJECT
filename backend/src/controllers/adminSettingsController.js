import CompanySetting from '../models/CompanySetting.js';
import PlatformMeta from '../models/PlatformMeta.js';
import User from '../models/User.js';
import { getMergedEstimationConfig } from '../utils/estimationEngine.js';

/**
 * GET /api/admin/settings
 */
export async function getAdminSettings(req, res, next) {
  try {
    let companySettings = await CompanySetting.findOne({ key: 'thulasy_settings' }).lean();
    if (!companySettings) {
      companySettings = await CompanySetting.create({ key: 'thulasy_settings' });
    }

    res.status(200).json({
      success: true,
      data: {
        adminProfile: req.user,
        companySettings: {
          ...companySettings,
          estimationConfig: getMergedEstimationConfig(companySettings),
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/admin/settings/profile
 */
export async function updateAdminProfile(req, res, next) {
  try {
    const { name, phone, companyName } = req.body;
    if (!name || String(name).trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Full name must be at least 2 characters.',
      });
    }

    const updated = await User.findByIdAndUpdate(
      req.user._id,
      {
        $set: {
          name: String(name).trim(),
          ...(phone !== undefined ? { phone: String(phone).trim() } : {}),
          ...(companyName !== undefined ? { companyName: String(companyName).trim() } : {}),
        },
      },
      { new: true, runValidators: true }
    );

    res.status(200).json({
      success: true,
      message: 'Administrator profile updated.',
      data: { adminProfile: updated },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/admin/settings/password
 */
export async function changeAdminPassword(req, res, next) {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password, new password, and confirmation are required.',
      });
    }

    if (String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long.',
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'New password and confirmation do not match.',
      });
    }

    const adminUser = await User.findById(req.user._id).select('+password');
    const isMatch = await adminUser.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    adminUser.password = newPassword;
    await adminUser.save();

    res.status(200).json({
      success: true,
      message: 'Administrator password changed successfully.',
    });
  } catch (error) {
    next(error);
  }
}

function parseJsonObjectField(rawValue, fieldLabel) {
  if (typeof rawValue !== 'string') {
    return rawValue && typeof rawValue === 'object' ? rawValue : {};
  }
  try {
    const parsed = JSON.parse(rawValue);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      const err = new Error(`Invalid object payload for ${fieldLabel}.`);
      err.statusCode = 400;
      throw err;
    }
    return parsed;
  } catch (error) {
    if (error.statusCode === 400) throw error;
    const err = new Error(`Malformed JSON provided for ${fieldLabel}.`);
    err.statusCode = 400;
    throw err;
  }
}

/**
 * PUT /api/admin/settings/company
 */
export async function updateCompanySettings(req, res, next) {
  try {
    const existing =
      (await CompanySetting.findOne({ key: 'thulasy_settings' })) ||
      new CompanySetting({ key: 'thulasy_settings' });

    const fields = [
      'companyName',
      'ownerName',
      'subtitle',
      'contactEmail',
      'supportEmail',
      'contactPhone',
      'alternatePhone',
      'gstNumber',
      'address',
      'city',
      'state',
      'pincode',
    ];

    for (const field of fields) {
      if (req.body[field] !== undefined) {
        existing[field] = String(req.body[field]).trim();
      }
    }

    if (req.file) {
      existing.logoUrl = `/uploads/branding/${req.file.filename}`;
    } else if (req.body.logoUrl !== undefined) {
      existing.logoUrl = String(req.body.logoUrl).trim();
    }

    if (req.body.notificationPreferences) {
      const prefs = parseJsonObjectField(
        req.body.notificationPreferences,
        'notificationPreferences'
      );
      existing.notificationPreferences = {
        ...existing.notificationPreferences.toObject(),
        ...prefs,
      };
    }

    if (req.body.securitySettings) {
      const sec = parseJsonObjectField(req.body.securitySettings, 'securitySettings');
      existing.securitySettings = {
        ...existing.securitySettings.toObject(),
        ...sec,
      };
    }

    if (req.body.estimationConfig) {
      const est = parseJsonObjectField(req.body.estimationConfig, 'estimationConfig');
      const currentEst = getMergedEstimationConfig(existing);
      existing.estimationConfig = {
        ...currentEst,
        ...est,
        qualityMultipliers: {
          ...currentEst.qualityMultipliers,
          ...(est.qualityMultipliers || {}),
        },
        constructionTypeMultipliers: {
          ...currentEst.constructionTypeMultipliers,
          ...(est.constructionTypeMultipliers || {}),
        },
        buildingTypeMultipliers: {
          ...currentEst.buildingTypeMultipliers,
          ...(est.buildingTypeMultipliers || {}),
        },
      };
    }

    await existing.save();

    await PlatformMeta.findOneAndUpdate(
      { key: 'platform_foundation' },
      {
        $set: {
          companyName: existing.companyName,
          subtitle: existing.subtitle,
        },
      }
    );

    res.status(200).json({
      success: true,
      message: 'Company & platform settings updated.',
      data: { companySettings: existing },
    });
  } catch (error) {
    next(error);
  }
}
