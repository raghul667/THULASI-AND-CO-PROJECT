import Consultancy from '../models/Consultancy.js';
import Notification from '../models/Notification.js';

const VALID_BOOKING_STATUSES = [
  'Pending',
  'Approved',
  'Rejected',
  'Rescheduled',
  'Completed',
];

function escapeRegex(value = '') {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * GET /api/admin/consultancy
 */
export async function listConsultancies(req, res, next) {
  try {
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || 'All').trim();

    const filter = {};
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { bookingId: regex },
        { customerId: regex },
        { customerName: regex },
        { projectType: regex },
        { siteLocation: regex },
        { assignedConsultant: regex },
      ];
    }
    if (status && status !== 'All') filter.status = status;

    const bookings = await Consultancy.find(filter)
      .populate('customer', 'customerId name email phone companyName')
      .sort({ preferredDate: 1, createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      data: { bookings },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/admin/consultancy/:id
 * Approve, reject, reschedule, assign consultant, add notes, and notify customer on status change.
 */
export async function updateConsultancyBooking(req, res, next) {
  try {
    const booking = await Consultancy.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Consultancy booking not found.',
      });
    }

    const previousStatus = booking.status;
    const { status, scheduledDate, assignedConsultant, consultancyNotes } = req.body;

    if (status !== undefined) {
      if (!VALID_BOOKING_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          message: `Invalid booking status. Allowed: ${VALID_BOOKING_STATUSES.join(', ')}.`,
        });
      }
      booking.status = status;
    }

    if (scheduledDate !== undefined) {
      booking.scheduledDate = scheduledDate ? new Date(scheduledDate) : null;
    }
    if (assignedConsultant !== undefined) {
      booking.assignedConsultant = String(assignedConsultant).trim();
    }
    if (consultancyNotes !== undefined) {
      booking.consultancyNotes = String(consultancyNotes).trim();
    }

    await booking.save();

    if (status && status !== previousStatus) {
      const consultantNote = booking.assignedConsultant
        ? ` Assigned consultant: ${booking.assignedConsultant}.`
        : '';
      await Notification.create({
        recipient: booking.customer,
        recipientRole: 'customer',
        title: `Consultancy Booking ${booking.bookingId} ${booking.status}`,
        message: `Your civil consultancy booking for "${booking.projectType}" is now ${booking.status}.${consultantNote}`,
        type: 'Consultancy',
        referenceId: booking.bookingId,
      });
    }

    res.status(200).json({
      success: true,
      message: `Consultancy booking ${booking.bookingId} updated (${booking.status}).`,
      data: { booking },
    });
  } catch (error) {
    next(error);
  }
}
