import { create } from 'zustand';
import { menuApi } from '@/services/menu';
import type { MenuNode, MenuScope } from '@/types/menu';

interface MenuState {
    menus: MenuNode[];
    scope: MenuScope | null;
    loading: boolean;
    loaded: boolean;
    load: (force?: boolean) => Promise<void>;
}

/**
 * 当前登录用户的菜单树与可管理范围。
 * 普通用户调用 scope 接口会返回 403，此时 scope 为 null。
 */
export const useMenuStore = create<MenuState>((set, get) => ({
    menus: [],
    scope: null,
    loading: false,
    loaded: false,
    load: async (force = false) => {
        if (get().loading || (get().loaded && !force)) {
            return;
        }
        set({ loading: true });
        const [menusResult, scopeResult] = await Promise.allSettled([
            menuApi.current(),
            menuApi.scope(),
        ]);
        set((state) => ({
            menus: menusResult.status === 'fulfilled' ? menusResult.value : state.menus,
            scope: scopeResult.status === 'fulfilled' ? scopeResult.value : state.scope,
            loading: false,
            loaded: true,
        }));
    },
}));
