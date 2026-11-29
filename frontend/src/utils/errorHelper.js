// Hàm lấy câu thông báo lỗi dễ hiểu từ phản hồi của backend
// Mọi service và Gateway trả lỗi theo dạng chung { code, message, details }
// Ưu tiên dịch theo mã lỗi (code), nếu chưa có bản dịch thì dùng message gốc
export function getErrorText( error, t ) {
  const body = error.response?.data;

  // Dữ liệu gửi lên sai: backend trả 400 với code VALIDATION_ERROR
  if ( body?.code === 'VALIDATION_ERROR' ) {
    return t( 'error.validation' );
  }

  if ( body?.code ) {
    const key = 'error.' + body.code;
    const translated = t( key );

    // t() trả về chính khóa nếu chưa có bản dịch
    if ( translated !== key ) {
      return translated;
    }
    if ( body.message ) {
      return body.message;
    }
  }

  if ( error.code === 'ERR_NETWORK' ) {
    return t( 'error.network' );
  }

  return error.message;
}
