-- ============================================================
-- 국내 출장 정산 — 날짜별 계기판 직접 입력
--
-- 운전주보(시트3)의 계기판은 "정산월 시작 계기판 + 앞선 날들의 주행거리"로 이어서 계산한다.
-- 그런데 운전주보에 적지 않는 개인 주행(주말 등)이 끼면 다음 운행일의 계기판이 달라지므로,
-- 날짜별로도 "이 날 시작 시점의 계기판"을 직접 입력할 수 있게 한다.
--
--   domestic_trip_days.odometer
--     NULL     : 앞선 기록에서 이어서 계산한다 (기본)
--     NOT NULL : 이 날부터 이 값에서 새로 시작한다
--
-- 저장 RPC(save_domestic_trip_settlement)는 인자 목록이 그대로이고 p_days 안에 odometer가
-- 더 들어올 수 있게만 바뀐다. 031의 같은 시그니처 함수를 교체한다.
--
-- 반복 실행해도 안전하다.
-- ============================================================

ALTER TABLE public.domestic_trip_days
  ADD COLUMN IF NOT EXISTS odometer numeric(9,1);

ALTER TABLE public.domestic_trip_days DROP CONSTRAINT IF EXISTS domestic_trip_days_odometer_chk;
ALTER TABLE public.domestic_trip_days
  ADD CONSTRAINT domestic_trip_days_odometer_chk CHECK (odometer IS NULL OR odometer >= 0);

CREATE OR REPLACE FUNCTION public.save_domestic_trip_settlement(
  p_year integer,
  p_month integer,
  p_rank_level integer,
  p_odometer_start integer,
  p_vehicle_type_id uuid,
  p_fuel_unit_price integer,
  p_days jsonb
)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_id uuid;
  v_updated timestamptz;
  v_end date;
  v_start date;
  v_days jsonb := coalesce(p_days, '[]'::jsonb);
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not authenticated' USING ERRCODE = '28000';
  END IF;
  IF p_year NOT BETWEEN 2000 AND 2100 OR p_month NOT BETWEEN 1 AND 12 THEN
    RAISE EXCEPTION 'invalid settlement month: %-%', p_year, p_month USING ERRCODE = '22023';
  END IF;
  IF jsonb_typeof(v_days) <> 'array' THEN
    RAISE EXCEPTION 'p_days must be a json array' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(v_days) > 31 THEN
    RAISE EXCEPTION 'too many days: %', jsonb_array_length(v_days) USING ERRCODE = '22023';
  END IF;

  -- 정산 기간: 전월 16일 ~ 당월 15일
  v_end := make_date(p_year, p_month, 15);
  v_start := (make_date(p_year, p_month, 16) - interval '1 month')::date;

  IF EXISTS (
    SELECT 1
    FROM jsonb_to_recordset(v_days) AS x(date date)
    GROUP BY x.date
    HAVING count(*) > 1 OR x.date IS NULL OR x.date < v_start OR x.date > v_end
  ) THEN
    RAISE EXCEPTION 'days must be unique and inside % ~ %', v_start, v_end USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.domestic_trip_settlements AS s
    (user_id, year, month, rank_level, odometer_start, vehicle_type_id, fuel_unit_price)
  VALUES
    (v_uid, p_year, p_month, p_rank_level, p_odometer_start, p_vehicle_type_id,
     CASE WHEN p_vehicle_type_id IS NULL THEN p_fuel_unit_price ELSE NULL END)
  ON CONFLICT (user_id, year, month) DO UPDATE
    SET rank_level = EXCLUDED.rank_level,
        odometer_start = EXCLUDED.odometer_start,
        vehicle_type_id = EXCLUDED.vehicle_type_id,
        fuel_unit_price = EXCLUDED.fuel_unit_price
  RETURNING s.id INTO v_id;

  DELETE FROM public.domestic_trip_days d
  WHERE d.settlement_id = v_id
    AND d.date NOT IN (SELECT x.date FROM jsonb_to_recordset(v_days) AS x(date date));

  INSERT INTO public.domestic_trip_days AS d
    (settlement_id, date, lodging, from_place, to_place, route_s1, route_s2, route_s3,
     modes, fare, toll, parking, purpose, km, round_trip, odometer)
  SELECT
    v_id,
    x.date,
    coalesce(x.lodging, 0),
    coalesce(x.from_place, ''),
    coalesce(x.to_place, ''),
    x.route_s1,
    x.route_s2,
    x.route_s3,
    coalesce(x.modes, '{}'),
    x.fare,
    x.toll,
    x.parking,
    coalesce(x.purpose, ''),
    x.km,
    coalesce(x.round_trip, true),
    x.odometer
  FROM jsonb_to_recordset(v_days) AS x(
    date date, lodging smallint, from_place text, to_place text,
    route_s1 boolean, route_s2 boolean, route_s3 boolean,
    modes text[], fare integer, toll integer, parking integer,
    purpose text, km numeric, round_trip boolean, odometer numeric
  )
  ON CONFLICT (settlement_id, date) DO UPDATE
    SET lodging = EXCLUDED.lodging,
        from_place = EXCLUDED.from_place,
        to_place = EXCLUDED.to_place,
        route_s1 = EXCLUDED.route_s1,
        route_s2 = EXCLUDED.route_s2,
        route_s3 = EXCLUDED.route_s3,
        modes = EXCLUDED.modes,
        fare = EXCLUDED.fare,
        toll = EXCLUDED.toll,
        parking = EXCLUDED.parking,
        purpose = EXCLUDED.purpose,
        km = EXCLUDED.km,
        round_trip = EXCLUDED.round_trip,
        odometer = EXCLUDED.odometer;

  UPDATE public.domestic_trip_settlements
    SET updated_at = now()
    WHERE id = v_id
    RETURNING updated_at INTO v_updated;

  RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION public.save_domestic_trip_settlement(integer, integer, integer, integer, uuid, integer, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_domestic_trip_settlement(integer, integer, integer, integer, uuid, integer, jsonb) TO authenticated, service_role;

-- ============================================================
-- 확인 절차 (적용 후 Supabase SQL Editor에서)
--   select column_name, data_type from information_schema.columns
--     where table_name = 'domestic_trip_days' and column_name = 'odometer';   -- numeric 1건
--   select proname, pronargs from pg_proc where proname = 'save_domestic_trip_settlement';   -- 7개 인자 1건
-- ============================================================
