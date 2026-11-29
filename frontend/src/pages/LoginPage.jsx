import React, { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Alert, Button, Form, Input } from 'antd';
import { LockOutlined, UserOutlined } from '@ant-design/icons';
import Logo from '../components/Logo';
import { useAuth } from '../auth/AuthContext';
import { useLanguage } from '../i18n/LanguageContext';
import { getErrorText } from '../utils/errorHelper';

// Trang đăng nhập: gọi POST /api/auth/login qua Gateway, vai trò lấy từ phản hồi của Auth Service
export default function LoginPage() {

  const { user, login } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const location = useLocation();
  const [ errorText, setErrorText ] = useState( null );
  const [ submitting, setSubmitting ] = useState( false );

  // Đã đăng nhập: quay lại trang đang mở trước đó (hoặc trang chủ)
  if ( user ) {
    return <Navigate to = { location.state?.from || '/' } replace />;
  }

  const handleFinish = async ( { username, password } ) => {
    setSubmitting( true );
    setErrorText( null );
    try {
      await login( username.trim(), password );
    } catch ( error ) {
      setErrorText( getErrorText( error, t ) );
      setSubmitting( false );
    }
  };

  return (
    <div className = "login-screen">
      <div className = "login-card">

        <div className = "login-card-header">
          <div className = "navbar-brand-box">
            <Logo size = { 44 } />
            <div>
              <div className = "navbar-brand-name">{ t( 'brand.name' ) }</div>
              <div className = "navbar-brand-desc">{ t( 'brand.sub' ) }</div>
            </div>
          </div>
          <div className = "language-switch">
            <button className = { language === 'vi' ? 'is-active' : '' } onClick = { () => setLanguage( 'vi' ) }>VI</button>
            <button className = { language === 'en' ? 'is-active' : '' } onClick = { () => setLanguage( 'en' ) }>EN</button>
          </div>
        </div>

        <div className = "login-card-body">
          <h1 className = "login-title">{ t( 'login.title' ) }</h1>
          <p className = "login-subtitle">{ t( 'login.subtitle' ) }</p>

          { errorText && <Alert className = "login-error" type = "error" showIcon message = { errorText } /> }

          <Form layout = "vertical" requiredMark = { false } onFinish = { handleFinish } disabled = { submitting }>
            <Form.Item
              name = "username"
              label = { t( 'login.username' ) }
              rules = { [ { required: true, whitespace: true, message: t( 'login.usernameRequired' ) } ] }
            >
              <Input size = "large" prefix = { <UserOutlined /> } autoComplete = "username" autoFocus />
            </Form.Item>
            <Form.Item
              name = "password"
              label = { t( 'login.password' ) }
              rules = { [ { required: true, message: t( 'login.passwordRequired' ) } ] }
            >
              <Input.Password size = "large" prefix = { <LockOutlined /> } autoComplete = "current-password" />
            </Form.Item>
            <Button type = "primary" htmlType = "submit" size = "large" block loading = { submitting }>
              { t( 'login.submit' ) }
            </Button>
          </Form>
        </div>

      </div>
    </div>
  );
}
