import { Controller, Get, Patch, Delete, Param, Body, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { UserRole } from '@testfarm/shared';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RolesGuard } from '../guards/roles.guard';
import { Roles } from '../decorators/roles.decorator';
import { ManageUserUseCase } from '../../application/usecases/auth/manage-user.usecase';

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class UserController {
  constructor(private readonly manageUser: ManageUserUseCase) {}

  @Get()
  @ApiOperation({ summary: 'List all users (admin only)' })
  async list() {
    const users = await this.manageUser.listUsers();
    return { data: users };
  }

  @Patch(':id/role')
  @ApiOperation({ summary: 'Change user role (admin only)' })
  async changeRole(@Param('id') id: string, @Body('role') role: UserRole) {
    const user = await this.manageUser.changeRole(id, role);
    return { data: user };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a user (admin only)' })
  async remove(@Param('id') id: string) {
    await this.manageUser.removeUser(id);
  }
}
