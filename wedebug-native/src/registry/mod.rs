use std::collections::HashMap;
use crate::core::module::{DebugModule, InspectionContext, ModuleMeta, ModuleOutput};

/// Central registry for all WeDebug inspection modules.
/// Add new debugging features by implementing `DebugModule` and calling `register`.
pub struct ModuleRegistry {
    order: Vec<String>,
    modules: HashMap<String, Box<dyn DebugModule>>,
}

impl Default for ModuleRegistry {
    fn default() -> Self {
        Self::new()
    }
}

impl ModuleRegistry {
    pub fn new() -> Self {
        Self {
            order: Vec::new(),
            modules: HashMap::new(),
        }
    }

    pub fn register<M: DebugModule + 'static>(&mut self, module: M) {
        let id = module.meta().id;
        if !self.modules.contains_key(&id) {
            self.order.push(id.clone());
        }
        self.modules.insert(id, Box::new(module));
    }

    pub fn list_meta(&self) -> Vec<ModuleMeta> {
        self.order
            .iter()
            .filter_map(|id| self.modules.get(id).map(|m| m.meta()))
            .collect()
    }

    pub fn run_all(&self, ctx: &InspectionContext<'_>) -> HashMap<String, ModuleOutput> {
        let mut results = HashMap::new();
        for id in &self.order {
            if let Some(module) = self.modules.get(id) {
                results.insert(id.clone(), module.run(ctx));
            }
        }
        results
    }
}
