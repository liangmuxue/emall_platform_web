import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    meta: {
      authority: ['rules'],
      icon: 'lucide:clapperboard',
      order: 40,
      title: '内容运营',
    },
    name: 'ContentOps',
    path: '/content',
    children: [
      {
        name: 'ContentArticles',
        path: 'articles',
        component: () => import('#/views/content/index.vue'),
        meta: {
          authority: ['rules'],
          icon: 'lucide:clapperboard',
          title: '视频与活动',
        },
      },
    ],
  },
];

export default routes;
