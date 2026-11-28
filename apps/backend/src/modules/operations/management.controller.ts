import { Body, Controller, Delete, Param, Patch, Post, Req, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { ManagementService, SessionUser } from "./management.service";

@Controller()
@UseGuards(AuthGuard, RolesGuard)
export class ManagementController {
  constructor(private readonly management: ManagementService) {}

  @Patch("organization")
  @Roles("admin", "editor")
  updateOrganization(@Body() body: { name?: string }) {
    return this.management.updateOrganization(body);
  }

  @Post("mines")
  @Roles("admin", "editor")
  createMine(@Body() body: { name?: string; location?: string }) {
    return this.management.createMine(body);
  }

  @Patch("mines/:id")
  @Roles("admin", "editor")
  async updateMine(
    @Param("id") id: string,
    @Body() body: { name?: string; location?: string },
    @Req() request: { user: SessionUser }
  ) {
    return this.management.updateMine(id, body, await this.management.scopeFor(request.user));
  }

  @Delete("mines/:id")
  @Roles("admin", "editor")
  async deleteMine(@Param("id") id: string, @Req() request: { user: SessionUser }) {
    return this.management.deleteMine(id, await this.management.scopeFor(request.user));
  }

  @Post("mines/:mineId/zones")
  @Roles("admin", "editor")
  async createZone(
    @Param("mineId") mineId: string,
    @Body() body: { name?: string; level?: string; sheetIndex?: number; anchorX?: number | null; anchorY?: number | null },
    @Req() request: { user: SessionUser }
  ) {
    return this.management.createZone(mineId, body, await this.management.scopeFor(request.user));
  }

  @Patch("zones/:id")
  @Roles("admin", "editor")
  async updateZone(
    @Param("id") id: string,
    @Body() body: { name?: string; level?: string; sheetIndex?: number; anchorX?: number | null; anchorY?: number | null },
    @Req() request: { user: SessionUser }
  ) {
    return this.management.updateZone(id, body, await this.management.scopeFor(request.user));
  }

  @Delete("zones/:id")
  @Roles("admin", "editor")
  async deleteZone(@Param("id") id: string, @Req() request: { user: SessionUser }) {
    return this.management.deleteZone(id, await this.management.scopeFor(request.user));
  }

  @Post("miners")
  @Roles("admin", "editor")
  async createMiner(@Body() body: Record<string, string>, @Req() request: { user: SessionUser }) {
    return this.management.createMiner(body, await this.management.scopeFor(request.user));
  }

  @Patch("miners/:id")
  @Roles("admin", "editor")
  async updateMiner(
    @Param("id") id: string,
    @Body() body: Record<string, string>,
    @Req() request: { user: SessionUser }
  ) {
    return this.management.updateMiner(id, body, await this.management.scopeFor(request.user));
  }

  @Delete("miners/:id")
  @Roles("admin", "editor")
  async deleteMiner(@Param("id") id: string, @Req() request: { user: SessionUser }) {
    return this.management.deleteMiner(id, await this.management.scopeFor(request.user));
  }

  @Post("devices")
  @Roles("admin", "editor")
  async createDevice(@Body() body: Record<string, string>, @Req() request: { user: SessionUser }) {
    return this.management.createDevice(body, await this.management.scopeFor(request.user));
  }

  @Patch("devices/:id")
  @Roles("admin", "editor")
  async updateDevice(
    @Param("id") id: string,
    @Body() body: Record<string, string | null>,
    @Req() request: { user: SessionUser }
  ) {
    return this.management.updateDevice(id, body, await this.management.scopeFor(request.user));
  }

  @Delete("devices/:id")
  @Roles("admin", "editor")
  async deleteDevice(@Param("id") id: string, @Req() request: { user: SessionUser }) {
    return this.management.deleteDevice(id, await this.management.scopeFor(request.user));
  }

  @Post("gateways")
  @Roles("admin", "editor")
  async createGateway(@Body() body: Record<string, string>, @Req() request: { user: SessionUser }) {
    return this.management.createGateway(body, await this.management.scopeFor(request.user));
  }

  @Patch("gateways/:id")
  @Roles("admin", "editor")
  async updateGateway(
    @Param("id") id: string,
    @Body() body: Record<string, string | number | null>,
    @Req() request: { user: SessionUser }
  ) {
    return this.management.updateGateway(id, body, await this.management.scopeFor(request.user));
  }

  @Delete("gateways/:id")
  @Roles("admin", "editor")
  async deleteGateway(@Param("id") id: string, @Req() request: { user: SessionUser }) {
    return this.management.deleteGateway(id, await this.management.scopeFor(request.user));
  }

  @Patch("alerts/:id")
  @Roles("admin", "editor", "operator")
  async updateAlert(
    @Param("id") id: string,
    @Body() body: { status?: string; note?: string },
    @Req() request: { user: SessionUser }
  ) {
    return this.management.updateAlert(id, body, request.user, await this.management.scopeFor(request.user));
  }

  @Post("import/preview")
  @Roles("admin", "editor")
  previewImport(@Body() body: { kind?: string; mineId?: string; csv?: string }) {
    return this.management.previewImport(body);
  }

  @Post("import/commit")
  @Roles("admin", "editor")
  async commitImport(
    @Body() body: { kind?: string; mineId?: string; csv?: string },
    @Req() request: { user: SessionUser }
  ) {
    return this.management.commitImport(body, await this.management.scopeFor(request.user));
  }
}
