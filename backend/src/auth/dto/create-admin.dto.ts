import { RegisterDto } from './register.dto';

/**
 * Admin mới dùng cùng quy tắc dữ liệu với đăng ký thông thường.
 * Role không nhận từ request mà được AuthService cố định thành ADMIN.
 */
export class CreateAdminDto extends RegisterDto {}
