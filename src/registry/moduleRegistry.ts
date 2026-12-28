import type { SimulatorModule } from '../core/types';
import { assetsModule } from '../modules/AssetsModule';
import { consoleModule } from '../modules/ConsoleModule';
import { cookiesModule } from '../modules/CookiesModule';
import { diagnosticsModule } from '../modules/DiagnosticsModule';
import { elementsModule } from '../modules/ElementsModule';
import { lightroomToolsModule } from '../modules/LightroomToolsModule';
import { nativeSourceModule } from '../modules/NativeSourceModule';
import { networkModule } from '../modules/NetworkModule';
import { overviewModule } from '../modules/OverviewModule';
import { performanceModule } from '../modules/PerformanceModule';
import { projectModule } from '../modules/ProjectModule';
import { reactToolkitModule } from '../modules/ReactToolkitModule';
import { reduxToolkitModule } from '../modules/ReduxToolkitModule';
import { remoteDebugModule } from '../modules/RemoteDebugModule';
import { serverDebugModule } from '../modules/ServerDebugModule';
import { storageModule } from '../modules/StorageModule';

/**
 * Central Simulator Module Registry.
 * Mirrors wedebug-native/src/registry/mod.rs.
 * Register new debugging panels here without changing layout or App shell code.
 */
class ModuleRegistry {
  private readonly order: string[] = [];
  private readonly modules = new Map<string, SimulatorModule>();

  register(module: SimulatorModule): void {
    if (!this.modules.has(module.id)) {
      this.order.push(module.id);
    }
    this.modules.set(module.id, module);
  }

  getAll(): SimulatorModule[] {
    return this.order
      .map((id) => this.modules.get(id))
      .filter((m): m is SimulatorModule => Boolean(m));
  }

  getByGroup(group: SimulatorModule['group']): SimulatorModule[] {
    return this.getAll().filter((m) => m.group === group);
  }

  getById(id: string): SimulatorModule | undefined {
    return this.modules.get(id);
  }
}

export const moduleRegistry = new ModuleRegistry();

// Register Inspector modules in DevTools workflow order (matches Rust modules/mod.rs)
moduleRegistry.register(overviewModule);
moduleRegistry.register(elementsModule);
moduleRegistry.register(consoleModule);
moduleRegistry.register(networkModule);
moduleRegistry.register(cookiesModule);
moduleRegistry.register(storageModule);
moduleRegistry.register(diagnosticsModule);
moduleRegistry.register(assetsModule);
moduleRegistry.register(performanceModule);
moduleRegistry.register(reactToolkitModule);
moduleRegistry.register(reduxToolkitModule);
moduleRegistry.register(lightroomToolsModule);
moduleRegistry.register(serverDebugModule);
moduleRegistry.register(remoteDebugModule);

// Register Project modules
moduleRegistry.register(nativeSourceModule);
moduleRegistry.register(projectModule);
