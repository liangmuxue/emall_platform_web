import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    meta: {
      authority: ['service'],
      icon: 'lucide:headset',
      order: 50,
      title: '客服',
    },
    name: 'ServiceDesk',
    path: '/service',
    children: [
      {
        name: 'SupportTickets',
        path: 'tickets',
        component: () => import('#/views/service/tickets.vue'),
        meta: {
          authority: ['service'],
          icon: 'lucide:headset',
          title: '客服工单',
        },
      },
    ],
  },
];

export default routes;
