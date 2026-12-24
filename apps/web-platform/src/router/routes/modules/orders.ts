import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    meta: {
      authority: ['aftersales'],
      icon: 'lucide:clipboard-list',
      order: 30,
      title: '订单',
    },
    name: 'Orders',
    path: '/orders',
    children: [
      {
        name: 'PlatformAfterSales',
        path: 'after-sales',
        component: () => import('#/views/orders/after-sales/index.vue'),
        meta: {
          authority: ['aftersales'],
          icon: 'lucide:scale',
          title: '售后仲裁',
        },
      },
      {
        name: 'PlatformAfterSaleReasons',
        path: 'after-sale-reasons',
        component: () => import('#/views/orders/after-sale-reasons.vue'),
        meta: {
          authority: ['aftersales'],
          icon: 'lucide:list-checks',
          title: '售后原因',
        },
      },
    ],
  },
];

export default routes;
