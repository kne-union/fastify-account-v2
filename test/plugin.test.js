'use strict';

const assert = require('node:assert/strict');
const Fastify = require('fastify');
const { buildApp } = require('./support/app');
const { obj, empty } = require('../libs/schema/response');

describe('插件配置', () => {
  it('obj() 缺省 properties 为 {}，避免 swagger Object.keys(undefined)', () => {
    const schema = obj('仅描述的开放对象');
    assert.deepEqual(schema.properties, {});
    assert.doesNotThrow(() => Object.keys(schema.properties));
  });

  it('empty() 未传说明时使用默认文案', () => {
    assert.equal(empty()[200].description, '操作成功，返回空对象');
    assert.equal(empty('初始化成功')[200].description, '初始化成功');
  });

  it('未配置 prefix 时按 name 与 version 生成', async () => {
    const app = await buildApp({ options: { prefix: undefined, name: 'member', version: '2.0.0' } });
    try {
      assert.ok(app.fastify.member.services.user);
      const response = await app.fastify.inject({ method: 'POST', url: '/api/member/v2.0.0/account/accountIsExists', payload: { email: 'a@test.com' } });
      assert.equal(response.statusCode, 200);
      assert.equal(response.json().isExists, false);
    } finally {
      await app.fastify.close();
    }
  });

  it('dbTableNamePrefix 作用于表名', async () => {
    const app = await buildApp({ options: { dbTableNamePrefix: 't_member_' } });
    try {
      assert.match(String(app.models.user.getTableName()), /^t_member_/);
    } finally {
      await app.fastify.close();
    }
  });

  it('getUserAuthenticate 可替换用户认证方式', async () => {
    let currentUser = null;
    const app = await buildApp({
      options: {
        getUserAuthenticate: () => async request => {
          request.userInfo = currentUser;
          request.authenticatePayload = { id: currentUser.id };
        }
      }
    });
    try {
      currentUser = await app.createUser({ nickname: '外部认证' });
      const response = await app.call('GET', '/user/getUserInfo');
      assert.equal(response.status, 200);
      assert.equal(response.body.userInfo.nickname, '外部认证');
    } finally {
      await app.fastify.close();
    }
  });

  it('暴露 services / models / authenticate / locale / translator 模块', async () => {
    const app = await buildApp();
    try {
      const { account } = app.fastify;
      for (const key of ['services', 'models', 'authenticate', 'locale', 'translator']) {
        assert.ok(account[key], key);
      }
      assert.equal(typeof account.authenticate.tokenUser, 'function');
    } finally {
      await app.fastify.close();
    }
  });

  it('未配置 sendMessage 时使用空实现，发送验证码仍成功', async () => {
    const fastify = Fastify({ logger: false });
    await fastify.register(require('@kne/fastify-sequelize'), { db: { dialect: 'sqlite', storage: ':memory:', logging: false } });
    await fastify.register(require('../index'), { isTest: true, prefix: '/api/v1' });
    await fastify.ready();
    await fastify.sequelize.sync();
    try {
      const response = await fastify.inject({
        method: 'POST',
        url: '/api/v1/account/sendEmailCode',
        payload: { email: 'silent@test.com' }
      });
      assert.equal(response.statusCode, 200);
      assert.match(response.json().code, /^\d{6}$/);
    } finally {
      await fastify.close();
    }
  });

  it('getSuperAdminInfo 默认返回空 setting，getAdminSetting 可注入', async () => {
    const plain = await buildApp();
    try {
      const { token } = await plain.createAdmin();
      const info = await plain.call('GET', '/admin/getSuperAdminInfo', { token });
      assert.equal(info.status, 200);
      assert.deepEqual(info.body.setting, {});
    } finally {
      await plain.fastify.close();
    }

    const custom = await buildApp({
      options: {
        getAdminSetting: async ({ userInfo }) => ({ appOpsEnabled: true, userId: userInfo.id })
      }
    });
    try {
      const { user, token } = await custom.createAdmin();
      const info = await custom.call('GET', '/admin/getSuperAdminInfo', { token });
      assert.equal(info.status, 200);
      assert.equal(info.body.setting.appOpsEnabled, true);
      assert.equal(info.body.setting.userId, user.id);
    } finally {
      await custom.fastify.close();
    }
  });

  it('adminSetting 只接受普通对象，数组、非对象或 getAdminSetting 的非法返回都变成空对象', async () => {
    const cases = [
      [{ adminSetting: { appOpsEnabled: false } }, { appOpsEnabled: false }],
      [{ adminSetting: ['enabled'] }, {}],
      [{ adminSetting: 'enabled' }, {}],
      [{ getAdminSetting: async () => null }, {}],
      [{ getAdminSetting: async () => ['enabled'] }, {}],
      [{ getAdminSetting: async () => 'enabled' }, {}]
    ];
    for (const [options, setting] of cases) {
      const app = await buildApp({ options });
      try {
        const { token } = await app.createAdmin();
        const info = await app.call('GET', '/admin/getSuperAdminInfo', { token });
        assert.equal(info.status, 200);
        assert.deepEqual(info.body.setting, setting);
      } finally {
        await app.fastify.close();
      }
    }
  });
});
