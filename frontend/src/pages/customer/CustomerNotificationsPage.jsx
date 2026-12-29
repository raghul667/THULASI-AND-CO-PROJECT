import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { customerAPI } from '../../services/api';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { SkeletonBlock } from '../../components/common/Loader';
import { formatDateShort } from '../../utils/exportUtils';

export function CustomerNotificationsPage() {
  const toast = useToast();
  const { setUnreadNotifications } = useCart();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await customerAPI.getNotifications();
      const list = res.data?.notifications || [];
      setNotifications(list);
      const unread = res.data?.unreadCount ?? list.filter((n) => !n.isRead).length;
      setUnreadNotifications(unread);
    } catch (err) {
      toast.error(err.message, 'Notifications Error');
    } finally {
      setLoading(false);
    }
  }, [toast, setUnreadNotifications]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markRead = async (id) => {
    try {
      await customerAPI.markNotificationRead(id);
      setNotifications((prev) => {
        const next = prev.map((n) => (n._id === id ? { ...n, isRead: true } : n));
        setUnreadNotifications(next.filter((n) => !n.isRead).length);
        return next;
      });
    } catch (err) {
      toast.error(err.message, 'Error');
    }
  };

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      await customerAPI.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadNotifications(0);
      toast.success('All notifications marked as read.', 'Updated');
    } catch (err) {
      toast.error(err.message, 'Action Failed');
    } finally {
      setMarkingAll(false);
    }
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          Notifications
        </h1>

        {unreadCount > 0 && (
          <Button
            variant="outline"
            size="sm"
            leftIcon={CheckCheck}
            loading={markingAll}
            onClick={handleMarkAllRead}
          >
            Mark All as Read ({unreadCount})
          </Button>
        )}
      </div>

      {loading ? (
        <SkeletonBlock className="h-44" />
      ) : notifications.length === 0 ? (
        <Card className="py-12 text-center space-y-2">
          <Bell className="w-10 h-10 text-concrete-400 mx-auto" />
          <p className="font-bold text-navy-900">No notifications yet</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <Card
              key={n._id}
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                !n.isRead ? 'border-l-4 border-l-gold-500 bg-gold-50/30' : ''
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge tone={n.isRead ? 'neutral' : 'gold'}>{n.type}</Badge>
                  <span className="text-xs font-mono text-concrete-500">
                    {formatDateShort(n.createdAt)}
                  </span>
                  {!n.isRead && (
                    <span className="text-[11px] font-bold uppercase tracking-wider text-gold-700">
                      Unread
                    </span>
                  )}
                </div>
                <p className="font-bold text-navy-900">{n.title}</p>
                <p className="text-sm text-concrete-600">{n.message}</p>
              </div>
              {!n.isRead && (
                <Button size="sm" variant="outline" leftIcon={CheckCheck} onClick={() => markRead(n._id)}>
                  Mark as Read
                </Button>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
