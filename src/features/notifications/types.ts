export type NotificationView = {
  id: string;
  type: string;
  title: string;
  body: string;
  href: string | null;
  read: boolean;
  createdAt: string;
};

export type NotificationCenterData = {
  syncEnabled: boolean;
  unreadCount: number;
  notifications: NotificationView[];
};
