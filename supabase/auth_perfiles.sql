-- =====================================================================
-- NeoSuplex / SuplexFit - Perfiles de Usuarios + Supabase Auth (Email & Google)
-- Ejecuta este archivo en: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- =====================================================================

-- 1. TABLA DE PERFILES VINCULADA A auth.users
CREATE TABLE IF NOT EXISTS public.perfiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    nombre TEXT NOT NULL DEFAULT '',
    apellido TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    avatar_url TEXT DEFAULT '',
    telefono TEXT NOT NULL DEFAULT '',
    direccion TEXT NOT NULL DEFAULT '',
    codigo_postal TEXT NOT NULL DEFAULT '',
    rol TEXT NOT NULL DEFAULT 'cliente' CHECK (rol IN ('cliente', 'proveedor')),
    puntos INTEGER NOT NULL DEFAULT 0 CHECK (puntos >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.perfiles ADD COLUMN IF NOT EXISTS telefono TEXT NOT NULL DEFAULT '';
ALTER TABLE public.perfiles ADD COLUMN IF NOT EXISTS direccion TEXT NOT NULL DEFAULT '';
ALTER TABLE public.perfiles ADD COLUMN IF NOT EXISTS codigo_postal TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_perfiles_email ON public.perfiles (email);

-- 2. COLUMNA OPCIONAL user_id EN pedidos (sin romper compras de invitados)
ALTER TABLE public.pedidos
ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_pedidos_user_id ON public.pedidos (user_id);

-- 3. TRIGGER updated_at EN perfiles
DROP TRIGGER IF EXISTS trg_perfiles_updated_at ON public.perfiles;
CREATE TRIGGER trg_perfiles_updated_at
BEFORE UPDATE ON public.perfiles
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- 4. ESQUEMA PRIVADO PARA TRIGGER DE ALTA DE USUARIO (Mejores prácticas de seguridad)
CREATE SCHEMA IF NOT EXISTS private;

CREATE OR REPLACE FUNCTION private.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_full_name TEXT;
    v_nombre TEXT;
    v_apellido TEXT;
    v_avatar TEXT;
BEGIN
    v_full_name := COALESCE(
        NEW.raw_user_meta_data ->> 'full_name',
        NEW.raw_user_meta_data ->> 'name',
        ''
    );

    v_nombre := COALESCE(
        NULLIF(NEW.raw_user_meta_data ->> 'nombre', ''),
        NULLIF(NEW.raw_user_meta_data ->> 'given_name', ''),
        NULLIF(split_part(v_full_name, ' ', 1), ''),
        ''
    );

    v_apellido := COALESCE(
        NULLIF(NEW.raw_user_meta_data ->> 'apellido', ''),
        NULLIF(NEW.raw_user_meta_data ->> 'family_name', ''),
        NULLIF(btrim(substring(v_full_name FROM length(split_part(v_full_name, ' ', 1)) + 1)), ''),
        ''
    );

    v_avatar := COALESCE(
        NEW.raw_user_meta_data ->> 'avatar_url',
        NEW.raw_user_meta_data ->> 'picture',
        ''
    );

    INSERT INTO public.perfiles (id, nombre, apellido, email, telefono, avatar_url, rol)
    VALUES (
        NEW.id,
        v_nombre,
        v_apellido,
        COALESCE(NEW.email, ''),
        COALESCE(NEW.raw_user_meta_data ->> 'telefono', ''),
        v_avatar,
        'cliente'
    )
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        avatar_url = COALESCE(NULLIF(EXCLUDED.avatar_url, ''), public.perfiles.avatar_url);

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.handle_new_user() FROM PUBLIC;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION private.handle_new_user();

-- 5. PROTEGER ROL Y PUNTOS PARA QUE UN USUARIO NO PUEDA AUTO-ASIGNARSE ADMIN
CREATE OR REPLACE FUNCTION private.protect_perfil_privileged_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF current_user IN ('authenticated', 'anon') THEN
        NEW.rol := OLD.rol;
        NEW.puntos := OLD.puntos;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_perfil_fields ON public.perfiles;
CREATE TRIGGER trg_protect_perfil_fields
BEFORE UPDATE ON public.perfiles
FOR EACH ROW
EXECUTE FUNCTION private.protect_perfil_privileged_fields();

-- 6. ROW LEVEL SECURITY (RLS) EN perfiles
ALTER TABLE public.perfiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Usuario lee su propio perfil" ON public.perfiles;
CREATE POLICY "Usuario lee su propio perfil"
ON public.perfiles
FOR SELECT
TO authenticated
USING ((SELECT auth.uid()) = id);

DROP POLICY IF EXISTS "Usuario actualiza su propio perfil" ON public.perfiles;
CREATE POLICY "Usuario actualiza su propio perfil"
ON public.perfiles
FOR UPDATE
TO authenticated
USING ((SELECT auth.uid()) = id)
WITH CHECK ((SELECT auth.uid()) = id);

GRANT SELECT, UPDATE ON public.perfiles TO authenticated;
