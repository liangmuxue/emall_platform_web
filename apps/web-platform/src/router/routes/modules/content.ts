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
        redirect: '/content/videos',
        meta: {
          authority: ['rules'],
          hideInMenu: true,
          title: '视频与活动',
        },
      },
      {
        name: 'ContentHomeSections',
        path: 'home-sections',
        component: () => import('#/views/content/home-sections.vue'),
        meta: {
          authority: ['rules'],
          icon: 'lucide:panels-top-left',
          title: '首页板块',
        },
      },
      {
        name: 'ContentVideos',
        path: 'videos',
        component: () => import('#/views/content/videos.vue'),
        meta: {
          authority: ['rules'],
          icon: 'lucide:video',
          title: '科普视频',
        },
      },
      {
        name: 'ContentLives',
        path: 'lives',
        component: () => import('#/views/content/lives.vue'),
        meta: {
          authority: ['rules'],
          icon: 'lucide:radio',
          title: '直播',
        },
      },
      {
        name: 'ContentTopics',
        path: 'topics',
        component: () => import('#/views/content/topics.vue'),
        meta: {
          authority: ['rules'],
          icon: 'lucide:layout-grid',
          title: '专题',
        },
      },
      {
        name: 'ContentPoints',
        path: 'points',
        component: () => import('#/views/content/notices.vue'),
        meta: {
          authority: ['rules'],
          icon: 'lucide:megaphone',
          title: '通知公告',
        },
      },
    ],
  },
];

export default routes;
