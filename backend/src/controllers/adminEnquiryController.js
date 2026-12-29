import Enquiry from '../models/Enquiry.js';
import Notification from '../models/Notification.js';

const VALID_ENQUIRY_STATUSES = ['New', 'In Progress', 'Responded', 'Closed'];

function escapeRegex(value = '') {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * GET /api/admin/enquiries
 */
export async function listEnquiries(req, res, next) {
  try {
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || 'All').trim();

    const filter = {};
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { enquiryId: regex },
        { customerId: regex },
        { customerName: regex },
        { customerEmail: regex },
        { subject: regex },
      ];
    }
    if (status && status !== 'All') filter.status = status;

    const [enquiries, counts] = await Promise.all([
      Enquiry.find(filter)
        .populate('customer', 'customerId name email phone companyName')
        .sort({ createdAt: -1 })
        .lean(),
      Enquiry.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    ]);

    res.status(200).json({
      success: true,
      data: {
        enquiries,
        counts,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/admin/enquiries/:id/respond
 */
export async function respondToEnquiry(req, res, next) {
  try {
    const { reply, status = 'Responded' } = req.body;
    if (!reply || !String(reply).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Response message is required.',
      });
    }

    const enquiry = await Enquiry.findById(req.params.id);
    if (!enquiry) {
      return res.status(404).json({
        success: false,
        message: 'Enquiry not found.',
      });
    }

    enquiry.responses.push({
      reply: String(reply).trim(),
      respondedBy: req.user._id,
      responderName: req.user.name,
    });
    if (VALID_ENQUIRY_STATUSES.includes(status)) {
      enquiry.status = status;
    } else {
      enquiry.status = 'Responded';
    }
    await enquiry.save();

    if (enquiry.customer) {
      await Notification.create({
        recipient: enquiry.customer,
        recipientRole: 'customer',
        title: `Response to Enquiry ${enquiry.enquiryId}`,
        message: `Our team replied to "${enquiry.subject}".`,
        type: 'Enquiry',
        referenceId: enquiry.enquiryId,
      });
    }

    res.status(200).json({
      success: true,
      message: `Response saved for enquiry ${enquiry.enquiryId}.`,
      data: { enquiry },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/admin/enquiries/:id/status
 */
export async function updateEnquiryStatus(req, res, next) {
  try {
    const { status } = req.body;
    if (!VALID_ENQUIRY_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid enquiry status. Allowed: ${VALID_ENQUIRY_STATUSES.join(', ')}.`,
      });
    }

    const enquiry = await Enquiry.findByIdAndUpdate(
      req.params.id,
      { $set: { status } },
      { new: true }
    );
    if (!enquiry) {
      return res.status(404).json({
        success: false,
        message: 'Enquiry not found.',
      });
    }

    res.status(200).json({
      success: true,
      message: `Enquiry ${enquiry.enquiryId} updated to ${status}.`,
      data: { enquiry },
    });
  } catch (error) {
    next(error);
  }
}
